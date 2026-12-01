-- Progress sync: the app records study actions on the device first (so it works offline), then
-- sends them here in batches. Each action carries the content key the app knows (for example
-- "eco100.w2.elasticity"); the database turns keys into permanent item ids.
--
-- Both functions run with the caller's own rights (security invoker), so the "own rows" security
-- rules on every student table still apply: nobody can read or write another student's progress.
-- Sending the same action twice is harmless.

alter table public.quiz_attempts add column title text check (char_length(title) <= 160);
alter table public.quiz_attempts drop constraint quiz_attempts_mode_check;
alter table public.quiz_attempts add constraint quiz_attempts_mode_check
  check (mode in ('quiz', 'practice', 'ordered', 'random', 'retry', 'mistakes', 'timed'));

-- Cards can be un-marked.
grant delete on public.flashcard_progress to authenticated;

/**
 * Apply a batch of study actions for the signed-in student.
 * ops: [{ "id": "<device id>", "type": "...", ...fields }]
 * Returns { "applied": [ids], "pending": [ids] }. "pending" actions point at content that is not
 * published yet; the app keeps them and tries again later.
 */
create function public.apply_progress_ops(ops jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  op jsonb;
  applied jsonb := '[]'::jsonb;
  pending jsonb := '[]'::jsonb;
  item uuid;
  ver uuid;
  ts timestamptz;
begin
  if uid is null then
    raise exception 'Sign in to save progress' using errcode = '42501';
  end if;
  if jsonb_typeof(ops) <> 'array' or jsonb_array_length(ops) > 500 then
    raise exception 'ops must be an array of at most 500 actions' using errcode = '22023';
  end if;

  for op in select * from jsonb_array_elements(ops) loop
    ts := coalesce((op ->> 'at')::timestamptz, now());
    -- Never accept times from the future (a wrong device clock would make them win every merge).
    if ts > now() then ts := now(); end if;
    item := null;

    if op ->> 'type' in ('lesson_open', 'lesson_complete', 'bookmark', 'answer') then
      select i.id, i.live_version_id into item, ver
      from public.content_items i
      where i.key = op ->> 'key' and i.status = 'published';
      if item is null then
        pending := pending || to_jsonb(op ->> 'id');
        continue;
      end if;
    end if;

    case op ->> 'type'
      when 'lesson_open' then
        insert into public.lesson_progress (user_id, lesson_id, last_opened_at)
        values (uid, item, ts)
        on conflict (user_id, lesson_id) do update
          set last_opened_at = greatest(public.lesson_progress.last_opened_at, excluded.last_opened_at);

      when 'lesson_complete' then
        if (op ->> 'done')::boolean then
          insert into public.lesson_progress (user_id, lesson_id, status, completed_at, completed_version, last_opened_at)
          values (uid, item, 'completed', ts, (select version from public.content_versions where id = ver), ts)
          on conflict (user_id, lesson_id) do update
            set status = 'completed', completed_at = excluded.completed_at, completed_version = excluded.completed_version;
        else
          update public.lesson_progress
            set status = 'in_progress', completed_at = null, completed_version = null
          where user_id = uid and lesson_id = item;
        end if;

      when 'bookmark' then
        if (op ->> 'on')::boolean then
          insert into public.bookmarks (user_id, item_id, created_at) values (uid, item, ts)
          on conflict do nothing;
        else
          delete from public.bookmarks where user_id = uid and item_id = item;
        end if;

      when 'card' then
        if op ->> 'status' is null then
          delete from public.flashcard_progress where user_id = uid and card_key = op ->> 'key';
        else
          insert into public.flashcard_progress (user_id, unit_id, card_key, status)
          values (uid, op ->> 'unit', op ->> 'key', op ->> 'status')
          on conflict (user_id, card_key) do update set status = excluded.status;
        end if;

      when 'answer' then
        insert into public.quiz_attempts (id, user_id, unit_id, mode, title, started_at)
        values ((op ->> 'attemptId')::uuid, uid, op ->> 'unit', op ->> 'mode', op ->> 'title', ts)
        on conflict (id) do nothing;
        insert into public.attempt_answers (id, attempt_id, user_id, question_id, question_version_id, response, correct, answered_at)
        values ((op ->> 'id')::uuid, (op ->> 'attemptId')::uuid, uid, item, ver, coalesce(op -> 'response', '{}'::jsonb), (op ->> 'correct')::boolean, ts)
        on conflict do nothing;

      when 'attempt_finish' then
        insert into public.quiz_attempts (id, user_id, unit_id, mode, title, started_at, finished_at, score, total)
        values ((op ->> 'attemptId')::uuid, uid, op ->> 'unit', op ->> 'mode', op ->> 'title', ts, ts, (op ->> 'score')::int, (op ->> 'total')::int)
        on conflict (id) do update
          set finished_at = excluded.finished_at, score = excluded.score, total = excluded.total, title = excluded.title;

      when 'focus' then
        insert into public.focus_sessions (id, user_id, unit_id, label, started_at, ended_at, planned_seconds, focused_seconds, completed)
        values ((op ->> 'sessionId')::uuid, uid, nullif(op ->> 'unit', ''), op ->> 'label', (op ->> 'startedAt')::timestamptz, ts,
          (op ->> 'plannedSeconds')::int, (op ->> 'focusedSeconds')::int, (op ->> 'completed')::boolean)
        on conflict (id) do update
          set ended_at = excluded.ended_at, focused_seconds = excluded.focused_seconds, completed = excluded.completed;

      else
        raise exception 'Unknown progress action %', op ->> 'type' using errcode = '22023';
    end case;

    applied := applied || to_jsonb(op ->> 'id');
  end loop;

  return jsonb_build_object('applied', applied, 'pending', pending);
end;
$$;

/** Everything the signed-in student has saved, keyed the way the app stores it on the device. */
create function public.my_progress()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (select (select auth.uid()) as uid),
  last_answers as (
    select distinct on (a.question_id) i.key, a.correct, a.answered_at
    from public.attempt_answers a
    join public.content_items i on i.id = a.question_id
    where a.user_id = (select uid from me)
    order by a.question_id, a.answered_at desc
  )
  select jsonb_build_object(
    'lessons', coalesce((
      select jsonb_object_agg(i.key, jsonb_build_object(
        'status', p.status,
        'lastOpened', (extract(epoch from p.last_opened_at) * 1000)::bigint,
        'completedAt', (extract(epoch from p.completed_at) * 1000)::bigint))
      from public.lesson_progress p join public.content_items i on i.id = p.lesson_id
      where p.user_id = (select uid from me)), '{}'::jsonb),
    'bookmarks', coalesce((
      select jsonb_object_agg(i.key, (extract(epoch from b.created_at) * 1000)::bigint)
      from public.bookmarks b join public.content_items i on i.id = b.item_id
      where b.user_id = (select uid from me)), '{}'::jsonb),
    'cards', coalesce((
      select jsonb_object_agg(card_key, status) from public.flashcard_progress
      where user_id = (select uid from me)), '{}'::jsonb),
    'answers', coalesce((
      select jsonb_object_agg(key, jsonb_build_object('correct', correct, 'at', (extract(epoch from answered_at) * 1000)::bigint))
      from last_answers), '{}'::jsonb),
    'attempts', coalesce((
      select jsonb_agg(x order by (x ->> 'finishedAt')::bigint desc) from (
        select jsonb_build_object('id', id, 'unitId', unit_id, 'mode', mode, 'title', coalesce(title, 'Practice'),
          'score', score, 'total', total, 'finishedAt', (extract(epoch from finished_at) * 1000)::bigint) as x
        from public.quiz_attempts
        where user_id = (select uid from me) and finished_at is not null
        order by finished_at desc limit 100) t), '[]'::jsonb),
    'focus', coalesce((
      select jsonb_agg(x order by (x ->> 'startedAt')::bigint desc) from (
        select jsonb_build_object('id', id, 'unitId', unit_id, 'label', label,
          'startedAt', (extract(epoch from started_at) * 1000)::bigint, 'endedAt', (extract(epoch from ended_at) * 1000)::bigint,
          'plannedSeconds', planned_seconds, 'focusedSeconds', focused_seconds, 'completed', completed) as x
        from public.focus_sessions
        where user_id = (select uid from me)
        order by started_at desc limit 200) t), '[]'::jsonb)
  );
$$;

revoke execute on function public.apply_progress_ops(jsonb), public.my_progress() from public, anon;
grant execute on function public.apply_progress_ops(jsonb), public.my_progress() to authenticated;
