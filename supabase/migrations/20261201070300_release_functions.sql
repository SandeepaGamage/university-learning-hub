-- The content workflow: Claude drafts, an admin reviews, and only an admin's approval publishes.
--
-- Claude (through the server-only upload path):  create_draft_release -> add_release_items -> submit_release
-- Admin (from the review screen):                 publish_release | request_release_changes | reject_release | add_review_note
--
-- Publishing runs as a separate database role, content_publisher, that has no permissions at all on
-- student tables. So publishing cannot change or reset anyone's progress, by design rather than by care.

-- ---------- Basic shape checks (the app validates fully with Zod before upload) ----------
create function public.content_body_problem(p_kind public.content_kind, b jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  t text;
  n int;
begin
  if b is null or jsonb_typeof(b) <> 'object' then
    return 'content must be a JSON object';
  end if;
  if b::text ~* '<\s*/?\s*(script|iframe|object|embed|style|link|meta)\y|javascript:' then
    return 'contains HTML or script, which is not allowed in content';
  end if;
  case p_kind
    when 'unit' then
      if jsonb_typeof(b -> 'name') is distinct from 'string' or jsonb_typeof(b -> 'code') is distinct from 'string' then
        return 'a unit needs a code and a name';
      end if;
      if coalesce(b ->> 'periodLabel', '') not in ('Week', 'Topic', 'Module') then
        return 'periodLabel must be Week, Topic or Module';
      end if;
    when 'week' then
      if jsonb_typeof(b -> 'title') is distinct from 'string' then return 'a week needs a title'; end if;
    when 'lesson' then
      if jsonb_typeof(b -> 'title') is distinct from 'string' then return 'a lesson needs a title'; end if;
      if jsonb_typeof(b -> 'blocks') is distinct from 'array' or jsonb_array_length(b -> 'blocks') = 0 then
        return 'a lesson needs at least one block';
      end if;
    when 'question' then
      t := b ->> 'type';
      if t is null or t not in ('mcq', 'multi', 'tf', 'num', 'short', 'match') then return 'unknown question type'; end if;
      if jsonb_typeof(b -> 'prompt') is distinct from 'string' then return 'a question needs a prompt'; end if;
      if jsonb_typeof(b -> 'explanation') is distinct from 'string' then return 'a question needs an explanation'; end if;
      if coalesce(b ->> 'source', '') not in ('workshop', 'lecture', 'extra') then return 'source must be workshop, lecture or extra'; end if;
      if t in ('mcq', 'multi') then
        if jsonb_typeof(b -> 'options') is distinct from 'array' then return 'options are missing'; end if;
        n := jsonb_array_length(b -> 'options');
        if n < 2 then return 'a choice question needs at least two options'; end if;
      end if;
      if t = 'mcq' and (jsonb_typeof(b -> 'answer') is distinct from 'number' or (b ->> 'answer')::numeric not between 0 and n - 1) then
        return 'the answer must point at one of the options';
      end if;
      if t = 'tf' and jsonb_typeof(b -> 'answer') is distinct from 'boolean' then return 'a true/false answer must be true or false'; end if;
      if t = 'num' and jsonb_typeof(b -> 'answer') is distinct from 'number' then return 'a calculation answer must be a number'; end if;
      if t = 'short' and jsonb_typeof(b -> 'modelAnswer') is distinct from 'string' then return 'a short-answer question needs a model answer'; end if;
    when 'quiz' then
      if jsonb_typeof(b -> 'title') is distinct from 'string' then return 'a quiz needs a title'; end if;
      if jsonb_typeof(b -> 'weekNumbers') is distinct from 'array' or jsonb_array_length(b -> 'weekNumbers') = 0 then
        return 'a quiz needs at least one week';
      end if;
  end case;
  return null;
end;
$$;

-- ---------- Claude's draft path (server only: service role, never the browser) ----------
create function public.create_draft_release(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev public.content_releases;
  v_id uuid;
begin
  if p ? 'previousReleaseId' and p ->> 'previousReleaseId' is not null then
    select * into v_prev from public.content_releases where id = (p ->> 'previousReleaseId')::uuid;
    if not found then raise exception 'Previous release % not found', p ->> 'previousReleaseId'; end if;
  end if;

  insert into public.content_releases (unit_id, title, description, revision, previous_release_id, validation_report, counts, source_files, created_by)
  values (
    p ->> 'unitId',
    p ->> 'title',
    coalesce(p ->> 'description', ''),
    coalesce(v_prev.revision + 1, 1),
    v_prev.id,
    coalesce(p -> 'validationReport', '{}'::jsonb),
    coalesce(p -> 'counts', '{}'::jsonb),
    coalesce(p -> 'sourceFiles', '[]'::jsonb),
    coalesce(p ->> 'createdBy', 'claude')
  )
  returning id into v_id;

  insert into public.audit_log (actor_label, action, release_id, details)
  values (coalesce(p ->> 'createdBy', 'claude'), 'draft_created', v_id, jsonb_build_object('title', p ->> 'title'));
  return v_id;
end;
$$;

-- Adds new versions to a draft release. Items: [{kind, key, unitId, weekNumber?, action?, changeSize?, body?}]
-- action defaults to "add" for a new key and "update" for an existing one. Nothing goes live here.
create function public.add_release_items(p_release uuid, p_items jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_release public.content_releases;
  e jsonb;
  v_item public.content_items;
  v_kind public.content_kind;
  v_action public.release_action;
  v_version_id uuid;
  v_problem text;
  v_count int := 0;
begin
  select * into v_release from public.content_releases where id = p_release for update;
  if not found then raise exception 'Release % not found', p_release; end if;
  if v_release.status <> 'draft' then
    raise exception 'Only draft releases can be changed (this one is %)', v_release.status;
  end if;
  if jsonb_typeof(p_items) <> 'array' then raise exception 'items must be an array'; end if;

  -- Units first, so other items can refer to them.
  for e in
    select x from jsonb_array_elements(p_items) x order by (x ->> 'kind' = 'unit') desc, (x ->> 'kind' = 'week') desc
  loop
    v_kind := (e ->> 'kind')::public.content_kind;
    select * into v_item from public.content_items where key = e ->> 'key' for update;

    if not found then
      v_action := coalesce((e ->> 'action')::public.release_action, 'add');
      if v_action <> 'add' then raise exception '% does not exist yet, so it can only be added', e ->> 'key'; end if;
      insert into public.content_items (unit_id, kind, key, week_number)
      values (e ->> 'unitId', v_kind, e ->> 'key', (e ->> 'weekNumber')::int)
      returning * into v_item;
    else
      v_action := coalesce((e ->> 'action')::public.release_action, case when v_item.live_version_id is null then 'add'::public.release_action else 'update'::public.release_action end);
      if v_item.kind <> v_kind or v_item.unit_id <> (e ->> 'unitId') or v_item.week_number is distinct from (e ->> 'weekNumber')::int then
        raise exception '% already exists as a different kind, unit or week', e ->> 'key';
      end if;
      if v_action = 'add' and v_item.live_version_id is not null then
        raise exception '% is already published; use update', e ->> 'key';
      end if;
      if v_action in ('update', 'remove') and (v_item.live_version_id is null or v_item.status <> 'published') then
        raise exception '% is not published, so it cannot be updated or removed', e ->> 'key';
      end if;
    end if;

    v_version_id := null;
    if v_action <> 'remove' then
      v_problem := public.content_body_problem(v_kind, e -> 'body');
      if v_problem is not null then raise exception '%: %', e ->> 'key', v_problem; end if;
      insert into public.content_versions (item_id, version, release_id, body, change_size)
      values (
        v_item.id,
        coalesce((select max(version) from public.content_versions where item_id = v_item.id), 0) + 1,
        p_release,
        e -> 'body',
        coalesce((e ->> 'changeSize')::public.change_size, case when v_action = 'add' then 'major'::public.change_size else 'minor'::public.change_size end)
      )
      returning id into v_version_id;
    end if;

    begin
      insert into public.release_items (release_id, item_id, action, version_id, base_version_id)
      values (p_release, v_item.id, v_action, v_version_id, case when v_action = 'add' then null else v_item.live_version_id end);
    exception when unique_violation then
      raise exception '% appears twice in this release', e ->> 'key';
    end;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create function public.submit_release(p_release uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_release public.content_releases;
begin
  select * into v_release from public.content_releases where id = p_release for update;
  if not found then raise exception 'Release % not found', p_release; end if;
  if v_release.status <> 'draft' then raise exception 'Only draft releases can be sent for review (this one is %)', v_release.status; end if;
  if not exists (select 1 from public.release_items where release_id = p_release) then
    raise exception 'This release has no changes';
  end if;
  update public.content_releases set status = 'in_review', submitted_at = now() where id = p_release;
  insert into public.audit_log (actor_label, action, release_id) values (v_release.created_by, 'submitted_for_review', p_release);
end;
$$;

-- ---------- Publishing (runs as content_publisher, which cannot touch student tables) ----------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'content_publisher') then
    create role content_publisher nologin;
  end if;
end
$$;
grant content_publisher to postgres;

grant select on public.content_items, public.content_versions, public.content_releases, public.release_items to content_publisher;
grant update (status, live_version_id) on public.content_items to content_publisher;
grant update (published_at) on public.content_versions to content_publisher;
grant update (status, published_at, reviewed_by, reviewed_at) on public.content_releases to content_publisher;
grant insert on public.audit_log to content_publisher;

create policy "Publisher reads items" on public.content_items for select to content_publisher using (true);
create policy "Publisher updates items" on public.content_items for update to content_publisher using (true) with check (true);
create policy "Publisher reads versions" on public.content_versions for select to content_publisher using (true);
create policy "Publisher stamps versions" on public.content_versions for update to content_publisher using (true) with check (true);
create policy "Publisher reads releases" on public.content_releases for select to content_publisher using (true);
create policy "Publisher updates releases" on public.content_releases for update to content_publisher using (true) with check (true);
create policy "Publisher reads release items" on public.release_items for select to content_publisher using (true);
create policy "Publisher writes audit log" on public.audit_log for insert to content_publisher with check (true);

create function public._apply_release(p_release uuid, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_problem text;
  v_added int := 0;
  v_updated int := 0;
  v_removed int := 0;
  v_bad text;
begin
  if not exists (select 1 from public.release_items where release_id = p_release) then
    raise exception 'This release has no changes';
  end if;

  for r in
    select ri.action, ri.item_id, ri.version_id, ri.base_version_id, i.key, i.kind, i.live_version_id as current_live, v.body
    from public.release_items ri
    join public.content_items i on i.id = ri.item_id
    left join public.content_versions v on v.id = ri.version_id
    where ri.release_id = p_release
    order by (i.kind = 'unit') desc, i.key
    for update of i
  loop
    if r.current_live is distinct from r.base_version_id then
      raise exception 'Conflict: % was changed by another release after this draft was made. Make a new revision.', r.key;
    end if;
    if r.action = 'remove' then
      update public.content_items set status = 'archived' where id = r.item_id;
      v_removed := v_removed + 1;
    else
      v_problem := public.content_body_problem(r.kind, r.body);
      if v_problem is not null then raise exception '%: %', r.key, v_problem; end if;
      update public.content_versions set published_at = now() where id = r.version_id;
      update public.content_items set live_version_id = r.version_id, status = 'published' where id = r.item_id;
      if r.action = 'add' then v_added := v_added + 1; else v_updated := v_updated + 1; end if;
    end if;
  end loop;

  -- The published site must stay whole after this release.
  select i.key into v_bad from public.content_items i join public.content_items u on u.key = i.unit_id
  where i.status = 'published' and u.status <> 'published' limit 1;
  if v_bad is not null then raise exception '% would be published inside a unit that is not published', v_bad; end if;

  select i.key into v_bad from public.content_items i
  where i.status = 'published' and i.kind in ('lesson', 'question')
    and not exists (
      select 1 from public.content_items w
      where w.kind = 'week' and w.unit_id = i.unit_id and w.week_number = i.week_number and w.status = 'published'
    )
  limit 1;
  if v_bad is not null then raise exception '% would be published without its week', v_bad; end if;

  select q.key into v_bad from public.content_items q
  join public.content_versions v on v.id = q.live_version_id
  cross join lateral jsonb_array_elements_text(v.body -> 'weekNumbers') wn
  where q.kind = 'quiz' and q.status = 'published'
    and not exists (
      select 1 from public.content_items w
      where w.kind = 'week' and w.unit_id = q.unit_id and w.week_number = wn::int and w.status = 'published'
    )
  limit 1;
  if v_bad is not null then raise exception '% covers a week that is not published', v_bad; end if;

  update public.content_releases
  set status = 'published', published_at = now(), reviewed_by = p_actor, reviewed_at = now()
  where id = p_release;

  insert into public.audit_log (actor_id, actor_label, action, release_id, details)
  values (p_actor, 'admin', 'published', p_release, jsonb_build_object('added', v_added, 'updated', v_updated, 'removed', v_removed));

  return jsonb_build_object('ok', true, 'added', v_added, 'updated', v_updated, 'removed', v_removed);
end;
$$;

-- An owner needs CREATE on the schema; grant it just for the ownership change.
grant create on schema public to content_publisher;
alter function public._apply_release(uuid, uuid) owner to content_publisher;
revoke create on schema public from content_publisher;

-- ---------- Admin actions (called from the review screen) ----------
create function public.publish_release(p_release uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_release public.content_releases;
  v_result jsonb;
  v_message text;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can publish content' using errcode = 'insufficient_privilege';
  end if;
  select * into v_release from public.content_releases where id = p_release for update;
  if not found then raise exception 'Release % not found', p_release; end if;
  if v_release.status <> 'in_review' then
    raise exception 'Only a release waiting for review can be published (this one is %)', v_release.status;
  end if;

  begin
    v_result := public._apply_release(p_release, v_actor);
  exception when others then
    -- Everything the publish did is rolled back; record why it failed.
    get stacked diagnostics v_message = message_text;
    update public.content_releases
    set status = 'failed', failure_reason = v_message, reviewed_by = v_actor, reviewed_at = now()
    where id = p_release;
    insert into public.audit_log (actor_id, actor_label, action, release_id, details)
    values (v_actor, 'admin', 'publish_failed', p_release, jsonb_build_object('error', v_message));
    return jsonb_build_object('ok', false, 'error', v_message);
  end;
  return v_result;
end;
$$;

create function public.request_release_changes(p_release uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_status public.release_status;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can review content' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Please say what needs to change'; end if;
  select status into v_status from public.content_releases where id = p_release for update;
  if not found then raise exception 'Release % not found', p_release; end if;
  if v_status <> 'in_review' then raise exception 'Only a release waiting for review can be sent back (this one is %)', v_status; end if;

  update public.content_releases set status = 'changes_requested', reviewed_by = v_actor, reviewed_at = now() where id = p_release;
  insert into public.review_notes (release_id, author_id, body) values (p_release, v_actor, trim(p_note));
  insert into public.audit_log (actor_id, actor_label, action, release_id) values (v_actor, 'admin', 'changes_requested', p_release);
end;
$$;

create function public.reject_release(p_release uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_status public.release_status;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can review content' using errcode = 'insufficient_privilege';
  end if;
  select status into v_status from public.content_releases where id = p_release for update;
  if not found then raise exception 'Release % not found', p_release; end if;
  if v_status not in ('in_review', 'changes_requested') then
    raise exception 'This release cannot be rejected (it is %)', v_status;
  end if;

  update public.content_releases set status = 'rejected', reviewed_by = v_actor, reviewed_at = now() where id = p_release;
  if coalesce(trim(p_note), '') <> '' then
    insert into public.review_notes (release_id, author_id, body) values (p_release, v_actor, trim(p_note));
  end if;
  insert into public.audit_log (actor_id, actor_label, action, release_id) values (v_actor, 'admin', 'rejected', p_release);
end;
$$;

-- A note on a release, optionally about one lesson or question (by key).
create function public.add_review_note(p_release uuid, p_body text, p_item_key text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_item uuid;
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can review content' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.content_releases where id = p_release) then
    raise exception 'Release % not found', p_release;
  end if;
  if p_item_key is not null then
    select id into v_item from public.content_items where key = p_item_key;
    if not found then raise exception 'No content with key %', p_item_key; end if;
  end if;
  insert into public.review_notes (release_id, item_id, author_id, body)
  values (p_release, v_item, v_actor, trim(p_body))
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------- Who may call what ----------
revoke execute on function public.content_body_problem(public.content_kind, jsonb) from public, anon, authenticated;
grant execute on function public.content_body_problem(public.content_kind, jsonb) to content_publisher, service_role;

revoke execute on function public.create_draft_release(jsonb) from public, anon, authenticated;
revoke execute on function public.add_release_items(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.submit_release(uuid) from public, anon, authenticated;
grant execute on function public.create_draft_release(jsonb) to service_role;
grant execute on function public.add_release_items(uuid, jsonb) to service_role;
grant execute on function public.submit_release(uuid) to service_role;

revoke execute on function public._apply_release(uuid, uuid) from public, anon, authenticated, service_role;

revoke execute on function public.publish_release(uuid) from public, anon;
revoke execute on function public.request_release_changes(uuid, text) from public, anon;
revoke execute on function public.reject_release(uuid, text) from public, anon;
revoke execute on function public.add_review_note(uuid, text, text) from public, anon;
grant execute on function public.publish_release(uuid) to authenticated;
grant execute on function public.request_release_changes(uuid, text) to authenticated;
grant execute on function public.reject_release(uuid, text) to authenticated;
grant execute on function public.add_review_note(uuid, text, text) to authenticated;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
