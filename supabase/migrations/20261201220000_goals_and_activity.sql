-- Daily goals, streaks, the study heatmap and weak-topic charts.
--
-- Study activity is not copied anywhere: these functions count it straight from the records that
-- already exist (focus sessions, finished lessons, answered questions, flashcard reviews), so a
-- day can never be counted twice and nothing can be added by hand. Opening the site never counts.
--
-- Only the goal is new data. Each change of goal is kept with the day it started, so earlier days
-- are always judged by the goal they had at the time.

create table public.study_goals (
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- The first day (in the student's time zone) this goal applies to.
  effective_day date not null,
  -- What is counted: 'any' = any study at all, or minutes focused, questions answered, flashcards reviewed, lessons finished.
  kind text not null check (kind in ('any', 'minutes', 'questions', 'cards', 'lessons')),
  target int not null check (target between 1 and 1000),
  edited_at timestamptz not null default now(),
  primary key (user_id, effective_day)
);

alter table public.study_goals enable row level security;
create policy "Own rows" on public.study_goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.study_goals from anon, authenticated;
grant select, insert, update, delete on public.study_goals to authenticated;

/**
 * Save goal changes. ops: [{ "id": "<device id>", "type": "goal", "day": "YYYY-MM-DD", "kind": "...", "target": n, "at": "..." }]
 * A goal can start at most two days before or after today (time zones), never further back, so
 * history cannot be rewritten to rescue a streak.
 */
create function public.apply_goal_ops(ops jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  op jsonb;
  applied jsonb := '[]'::jsonb;
  ts timestamptz;
  d date;
begin
  if uid is null then
    raise exception 'Sign in to save goals' using errcode = '42501';
  end if;
  if jsonb_typeof(ops) <> 'array' or jsonb_array_length(ops) > 100 then
    raise exception 'ops must be an array of at most 100 actions' using errcode = '22023';
  end if;
  for op in select * from jsonb_array_elements(ops) loop
    if op ->> 'type' <> 'goal' then
      raise exception 'Unknown goal action %', op ->> 'type' using errcode = '22023';
    end if;
    ts := least(coalesce((op ->> 'at')::timestamptz, now()), now());
    d := (op ->> 'day')::date;
    if d not between (ts at time zone 'UTC')::date - 2 and (ts at time zone 'UTC')::date + 2 then
      raise exception 'A goal can only start today' using errcode = '22023';
    end if;
    insert into public.study_goals (user_id, effective_day, kind, target, edited_at)
    values (uid, d, op ->> 'kind', (op ->> 'target')::int, ts)
    on conflict (user_id, effective_day) do update
      set kind = excluded.kind, target = excluded.target, edited_at = excluded.edited_at
      where public.study_goals.edited_at <= excluded.edited_at;
    applied := applied || to_jsonb(op ->> 'id');
  end loop;
  return jsonb_build_object('applied', applied, 'pending', '[]'::jsonb);
end;
$$;

/**
 * The signed-in student's study activity per day, from p_from to p_to (at most 400 days), with days
 * in time zone p_tz. Each day lists only what happened:
 *   m = minutes focused, l = lessons finished, q = different questions answered, c = flashcard answers.
 * Also returns every goal change.
 */
create function public.my_activity(p_from date, p_to date, p_tz text)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  tz text := coalesce((select name from pg_catalog.pg_timezone_names where name = p_tz limit 1), 'UTC');
begin
  if uid is null then
    raise exception 'Sign in to see your activity' using errcode = '42501';
  end if;
  if p_to < p_from or p_to - p_from > 400 then
    raise exception 'Choose at most 400 days' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'days', coalesce((
      select jsonb_object_agg(to_char(day, 'YYYY-MM-DD'), stats)
      from (
        select day, jsonb_strip_nulls(jsonb_build_object(
          'm', nullif(sum(m), 0), 'l', nullif(sum(l), 0), 'q', nullif(sum(q), 0), 'c', nullif(sum(c), 0))) as stats
        from (
          select (started_at at time zone tz)::date as day, round(sum(focused_seconds) / 60.0)::int as m, 0 as l, 0 as q, 0 as c
          from public.focus_sessions where user_id = uid group by 1
          union all
          select (completed_at at time zone tz)::date, 0, count(*)::int, 0, 0
          from public.lesson_progress where user_id = uid and completed_at is not null group by 1
          union all
          -- A question answered more than once on the same day counts once.
          select (answered_at at time zone tz)::date, 0, 0, count(distinct question_id)::int, 0
          from public.attempt_answers where user_id = uid group by 1
          union all
          select review_day, 0, 0, 0, count(*)::int
          from public.card_reviews where user_id = uid group by 1
        ) parts
        where day between p_from and p_to
        group by day
      ) per_day
      where stats <> '{}'::jsonb), '{}'::jsonb),
    'goals', coalesce((
      select jsonb_agg(jsonb_build_object('day', to_char(effective_day, 'YYYY-MM-DD'), 'kind', kind, 'target', target) order by effective_day)
      from public.study_goals where user_id = uid), '[]'::jsonb)
  );
end;
$$;

/**
 * For each question the student answered between p_from and p_to: [times answered, times right,
 * whether the last answer was right], keyed by the question's permanent key. Used for weak-topic charts.
 */
create function public.my_question_stats(p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(key, jsonb_build_array(n, right_n, last_right)), '{}'::jsonb)
  from (
    select ci.key, count(*)::int as n, count(*) filter (where a.correct)::int as right_n,
      (array_agg(a.correct order by a.answered_at desc))[1] as last_right
    from public.attempt_answers a
    join public.content_items ci on ci.id = a.question_id
    where a.user_id = (select auth.uid()) and a.answered_at >= p_from and a.answered_at < p_to
    group by ci.key
  ) s;
$$;

revoke execute on function public.apply_goal_ops(jsonb), public.my_activity(date, date, text), public.my_question_stats(timestamptz, timestamptz) from public, anon;
grant execute on function public.apply_goal_ops(jsonb), public.my_activity(date, date, text), public.my_question_stats(timestamptz, timestamptz) to authenticated;
