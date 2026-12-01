-- Admin review screen support.
--
-- 1. Staging content from the site's own content files. Claude writes lessons and questions into
--    the repository (content/), where every change is reviewed in a pull request. Once that code is
--    live, the admin screen compares those files with what is published and stages the differences
--    as a draft release here. Staging never publishes: the release still has to be reviewed and
--    approved with publish_release, exactly like any other draft.
-- 2. Reading a release's changes side by side (new version and the version it replaces).
-- 3. Abandoning a draft that was never sent for review (for example, an interrupted upload).

create function public.admin_stage_release(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (p ->> 'releaseId')::uuid;
  v_release public.content_releases;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can stage content' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') > 400 then
    raise exception 'items must be an array of at most 400 entries' using errcode = '22023';
  end if;

  if v_id is null then
    v_id := public.create_draft_release(jsonb_build_object(
      'title', p ->> 'title',
      'description', coalesce(p ->> 'description', ''),
      'unitId', p ->> 'unitId',
      'counts', coalesce(p -> 'counts', '{}'::jsonb),
      'sourceFiles', coalesce(p -> 'sourceFiles', '[]'::jsonb),
      'createdBy', 'claude (staged from the site''s content files)'
    ));
  else
    select * into v_release from public.content_releases where id = v_id;
    if not found then raise exception 'Release % not found', v_id; end if;
    if v_release.status <> 'draft' then
      raise exception 'Only a draft that has not been sent for review can be added to (this one is %)', v_release.status;
    end if;
  end if;

  if jsonb_array_length(p -> 'items') > 0 then
    perform public.add_release_items(v_id, p -> 'items');
  end if;
  if coalesce((p ->> 'submit')::boolean, false) then
    perform public.submit_release(v_id);
  end if;
  return v_id;
end;
$$;

-- Stop a draft that was never sent for review. Nothing it contains was ever live.
create function public.abandon_draft_release(p_release uuid)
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
  if v_status <> 'draft' then raise exception 'Only an unsent draft can be abandoned (this one is %)', v_status; end if;
  update public.content_releases set status = 'rejected', reviewed_by = v_actor, reviewed_at = now() where id = p_release;
  insert into public.audit_log (actor_id, actor_label, action, release_id) values (v_actor, 'admin', 'draft_abandoned', p_release);
end;
$$;

-- Every change in a release with the new body and the body it replaces. Runs with the caller's
-- rights, so only admins (who can read drafts) get rows.
create function public.release_changes(p_release uuid)
returns table (
  item_key text,
  kind public.content_kind,
  unit_id text,
  week_number int,
  action public.release_action,
  change_size public.change_size,
  new_version int,
  new_body jsonb,
  old_version int,
  old_body jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.key, i.kind, i.unit_id, i.week_number, ri.action, nv.change_size, nv.version, nv.body, ov.version, ov.body
  from public.release_items ri
  join public.content_items i on i.id = ri.item_id
  left join public.content_versions nv on nv.id = ri.version_id
  left join public.content_versions ov on ov.id = ri.base_version_id
  where ri.release_id = p_release
  order by i.unit_id, i.kind, i.week_number nulls first, i.key;
$$;

revoke execute on function public.admin_stage_release(jsonb), public.abandon_draft_release(uuid), public.release_changes(uuid) from public, anon;
grant execute on function public.admin_stage_release(jsonb), public.abandon_draft_release(uuid), public.release_changes(uuid) to authenticated;
