-- Student data: written only by each student's own actions, never by publishing.
--
-- Records point at permanent content item ids (never at versions they could lose), so content
-- updates cannot break or reset them. Rows that the app may create while offline use an id made
-- on the device, so sending the same row twice is harmless.

create table public.lesson_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.content_items (id),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  -- The lesson version the student finished, used for the "updated since you finished" badge.
  completed_version int check (completed_version > 0),
  completed_at timestamptz,
  last_opened_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id),
  check ((status = 'completed') = (completed_at is not null))
);

create table public.bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_id uuid not null references public.content_items (id),
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table public.quiz_attempts (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text not null check (unit_id ~ '^[a-z0-9]+$'),
  quiz_id uuid references public.content_items (id),
  mode text not null check (mode in ('quiz', 'practice', 'random', 'retry', 'mistakes', 'timed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score int check (score >= 0),
  total int check (total >= 0),
  duration_seconds int check (duration_seconds >= 0),
  check (score is null or total is null or score <= total)
);

create index quiz_attempts_user_idx on public.quiz_attempts (user_id, unit_id, started_at desc);

create table public.attempt_answers (
  id uuid primary key,
  attempt_id uuid not null references public.quiz_attempts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.content_items (id),
  -- The exact version answered, so history stays accurate after a question is corrected.
  question_version_id uuid not null references public.content_versions (id),
  response jsonb not null check (pg_column_size(response) < 8192),
  correct boolean not null,
  answered_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

create index attempt_answers_user_idx on public.attempt_answers (user_id, question_id, answered_at desc);

create table public.flashcard_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text not null check (unit_id ~ '^[a-z0-9]+$'),
  card_key text not null check (char_length(card_key) <= 200),
  status text not null check (status in ('known', 'learning')),
  updated_at timestamptz not null default now(),
  primary key (user_id, card_key)
);

create table public.learning_events (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  item_id uuid references public.content_items (id),
  kind text not null check (kind in ('lesson_opened', 'lesson_completed', 'quiz_finished', 'flashcards_reviewed', 'focus_finished')),
  at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb check (pg_column_size(details) < 4096)
);

create index learning_events_user_idx on public.learning_events (user_id, at desc);

create table public.focus_sessions (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  item_id uuid references public.content_items (id),
  label text check (char_length(label) <= 120),
  started_at timestamptz not null,
  ended_at timestamptz,
  planned_seconds int not null check (planned_seconds between 60 and 14400),
  focused_seconds int not null default 0 check (focused_seconds >= 0),
  completed boolean not null default false,
  check (ended_at is null or ended_at >= started_at)
);

create index focus_sessions_user_idx on public.focus_sessions (user_id, started_at desc);

create trigger lesson_progress_touch before update on public.lesson_progress
  for each row execute function public.touch_updated_at();
create trigger flashcard_progress_touch before update on public.flashcard_progress
  for each row execute function public.touch_updated_at();

-- ---------- Security rules: each student sees and changes only their own rows ----------
alter table public.lesson_progress enable row level security;
alter table public.bookmarks enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.attempt_answers enable row level security;
alter table public.flashcard_progress enable row level security;
alter table public.learning_events enable row level security;
alter table public.focus_sessions enable row level security;

create policy "Own rows" on public.lesson_progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows" on public.bookmarks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows" on public.quiz_attempts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows" on public.flashcard_progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows" on public.learning_events for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows" on public.focus_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- An answer must also belong to one of the student's own attempts.
create policy "Own rows" on public.attempt_answers for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.quiz_attempts a where a.id = attempt_id and a.user_id = (select auth.uid()))
  );

revoke all on public.lesson_progress, public.bookmarks, public.quiz_attempts, public.attempt_answers,
  public.flashcard_progress, public.learning_events, public.focus_sessions from anon, authenticated;

grant select, insert, update on public.lesson_progress, public.quiz_attempts, public.flashcard_progress,
  public.focus_sessions to authenticated;
grant select, insert on public.attempt_answers, public.learning_events to authenticated;
grant select, insert, delete on public.bookmarks to authenticated;
