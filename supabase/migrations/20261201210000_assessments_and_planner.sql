-- Assessment dates and a study plan.
--
-- Students add the dates of their quizzes, exams and assignments. The app suggests a study plan
-- (which lessons to read and what to practise on which day) using simple rules, and the student can
-- tick off, skip, move or add tasks. The plan is worked out on the device and saved here, so it
-- works offline and matches on every device. Nothing existing is changed.

create table public.assessments (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text not null check (unit_id ~ '^[a-z0-9]+$'),
  -- The unit quiz this is for (e.g. "eco100.q1"), when it matches one.
  quiz_id text check (char_length(quiz_id) between 1 and 100),
  title text not null check (char_length(trim(title)) between 1 and 120),
  kind text not null check (kind in ('quiz', 'test', 'exam', 'assignment', 'presentation', 'other')),
  due_at timestamptz not null,
  weeks int[] not null default '{}' check (cardinality(weeks) <= 30 and 1 <= all (weeks) and 60 >= all (weeks)),
  weight numeric(5, 2) check (weight between 0 and 100),
  notes text not null default '' check (char_length(notes) <= 2000),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz not null default now()
);
create index assessments_user_idx on public.assessments (user_id, due_at);

create table public.plan_items (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  assessment_id uuid references public.assessments (id) on delete set null,
  kind text not null check (kind in ('lesson', 'practice', 'flashcards', 'review', 'custom')),
  -- What the task points at: a lesson key, or a week number for practice.
  target text check (char_length(target) between 1 and 200),
  title text not null check (char_length(trim(title)) between 1 and 160),
  minutes int not null check (minutes between 5 and 480),
  status text not null default 'todo' check (status in ('todo', 'done', 'skipped')),
  -- 'auto' tasks come from the planner and may be replaced when it runs again; 'manual' ones never are.
  source text not null check (source in ('auto', 'manual')),
  position int not null default 0 check (position between 0 and 1000),
  created_at timestamptz not null default now(),
  edited_at timestamptz not null default now()
);
create index plan_items_user_idx on public.plan_items (user_id, day);
create index plan_items_assessment_idx on public.plan_items (assessment_id);

-- ---------- Security rules: each student sees and changes only their own rows ----------
alter table public.assessments enable row level security;
alter table public.plan_items enable row level security;
create policy "Own rows" on public.assessments for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- A task can only point at one of the student's own assessments.
create policy "Own rows" on public.plan_items for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (assessment_id is null or exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = (select auth.uid())))
  );
revoke all on public.assessments, public.plan_items from anon, authenticated;
grant select, insert, update, delete on public.assessments, public.plan_items to authenticated;

/**
 * Apply a batch of assessment and plan actions for the signed-in student.
 * ops: [{ "id": "<device id>", "type": "assessment" | "plan_item", "key": "<row id>", "at": "...", ..., "deleted"?: true }]
 * Returns { "applied": [ids], "pending": [] }, the same shape as apply_progress_ops.
 */
create function public.apply_planner_ops(ops jsonb)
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
  k uuid;
begin
  if uid is null then
    raise exception 'Sign in to save your plan' using errcode = '42501';
  end if;
  if jsonb_typeof(ops) <> 'array' or jsonb_array_length(ops) > 500 then
    raise exception 'ops must be an array of at most 500 actions' using errcode = '22023';
  end if;

  for op in select * from jsonb_array_elements(ops) loop
    ts := least(coalesce((op ->> 'at')::timestamptz, now()), now());
    k := (op ->> 'key')::uuid;

    case op ->> 'type'
      when 'assessment' then
        if (op ->> 'deleted')::boolean then
          delete from public.assessments where id = k and user_id = uid;
        else
          if not exists (select 1 from public.assessments where id = k)
             and (select count(*) from public.assessments where user_id = uid) >= 500 then
            raise exception 'You have reached the limit of 500 assessments' using errcode = '54000';
          end if;
          insert into public.assessments (id, user_id, unit_id, quiz_id, title, kind, due_at, weeks, weight, notes, completed, created_at, edited_at)
          values (k, uid, op ->> 'unit', nullif(op ->> 'quiz', ''), op ->> 'title', op ->> 'kind', (op ->> 'due')::timestamptz,
            coalesce((select array_agg(w::int) from jsonb_array_elements_text(coalesce(op -> 'weeks', '[]'::jsonb)) w), '{}'),
            (op ->> 'weight')::numeric, coalesce(op ->> 'notes', ''), coalesce((op ->> 'completed')::boolean, false), ts, ts)
          on conflict (id) do update
            set unit_id = excluded.unit_id, quiz_id = excluded.quiz_id, title = excluded.title, kind = excluded.kind,
                due_at = excluded.due_at, weeks = excluded.weeks, weight = excluded.weight, notes = excluded.notes,
                completed = excluded.completed, edited_at = excluded.edited_at
            where public.assessments.edited_at <= excluded.edited_at;
        end if;

      when 'plan_item' then
        if (op ->> 'deleted')::boolean then
          delete from public.plan_items where id = k and user_id = uid;
        else
          if not exists (select 1 from public.plan_items where id = k)
             and (select count(*) from public.plan_items where user_id = uid) >= 20000 then
            raise exception 'You have reached the limit of 20000 plan tasks' using errcode = '54000';
          end if;
          insert into public.plan_items (id, user_id, day, unit_id, assessment_id, kind, target, title, minutes, status, source, position, created_at, edited_at)
          values (k, uid, (op ->> 'day')::date, nullif(op ->> 'unit', ''), nullif(op ->> 'assessment', '')::uuid, op ->> 'kind',
            nullif(op ->> 'target', ''), op ->> 'title', (op ->> 'minutes')::int, coalesce(op ->> 'status', 'todo'), op ->> 'source',
            coalesce((op ->> 'position')::int, 0), ts, ts)
          on conflict (id) do update
            set day = excluded.day, unit_id = excluded.unit_id, assessment_id = excluded.assessment_id, kind = excluded.kind,
                target = excluded.target, title = excluded.title, minutes = excluded.minutes, status = excluded.status,
                source = excluded.source, position = excluded.position, edited_at = excluded.edited_at
            where public.plan_items.edited_at <= excluded.edited_at;
        end if;

      else
        raise exception 'Unknown planner action %', op ->> 'type' using errcode = '22023';
    end case;

    applied := applied || to_jsonb(op ->> 'id');
  end loop;

  return jsonb_build_object('applied', applied, 'pending', '[]'::jsonb);
end;
$$;

/** The signed-in student's assessments and plan tasks (from 60 days ago onwards), keyed the way the app stores them. */
create function public.my_planner()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'assessments', coalesce((
      select jsonb_object_agg(id, jsonb_build_object(
        'unit', unit_id, 'quiz', quiz_id, 'title', title, 'kind', kind, 'due', (extract(epoch from due_at) * 1000)::bigint,
        'weeks', to_jsonb(weeks), 'weight', weight, 'notes', notes, 'completed', completed,
        'editedAt', (extract(epoch from edited_at) * 1000)::bigint))
      from public.assessments where user_id = (select auth.uid())), '{}'::jsonb),
    'plan', coalesce((
      select jsonb_object_agg(id, jsonb_build_object(
        'day', to_char(day, 'YYYY-MM-DD'), 'unit', unit_id, 'assessment', assessment_id, 'kind', kind, 'target', target,
        'title', title, 'minutes', minutes, 'status', status, 'source', source, 'position', position,
        'editedAt', (extract(epoch from edited_at) * 1000)::bigint))
      from public.plan_items where user_id = (select auth.uid()) and day >= current_date - 60), '{}'::jsonb)
  );
$$;

revoke execute on function public.apply_planner_ops(jsonb), public.my_planner() from public, anon;
grant execute on function public.apply_planner_ops(jsonb), public.my_planner() to authenticated;
