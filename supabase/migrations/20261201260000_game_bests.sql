-- Break Room: personal bests in the solo games, and daily challenge results.
--
-- One row per student and game. Students cannot write rows directly: results go through
-- record_game_results(), which checks each game's limits (so a broken or edited result cannot
-- be saved) and keeps the better score. Nobody can see anyone else's bests.

create table public.game_bests (
  user_id uuid not null references public.profiles (id) on delete cascade,
  game text not null check (game in ('2048', 'snake', 'sudoku-easy', 'sudoku-medium', 'minesweeper', 'memory', 'word', 'reaction', 'ttt')),
  best bigint not null,
  plays integer not null default 0 check (plays >= 0),
  -- Sum of all scores; for Tic-Tac-Toe this is the number of wins.
  total bigint not null default 0 check (total >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);

alter table public.game_bests enable row level security;
create policy "Read own bests" on public.game_bests for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.game_bests from anon, authenticated;
grant select on public.game_bests to authenticated;

/** Each game's limits and whether a lower score is better. The app has the same list. */
create function public.game_rule(p_game text, out lo bigint, out hi bigint, out lower_better boolean)
language sql
immutable
set search_path = ''
as $$
  select r.lo, r.hi, r.lower_better from (values
    ('2048', 0::bigint, 10000000::bigint, false),
    ('snake', 0, 1000, false),
    ('sudoku-easy', 30000, 86400000, true),
    ('sudoku-medium', 30000, 86400000, true),
    ('minesweeper', 1000, 86400000, true),
    ('memory', 8, 1000, true),
    ('word', 1, 6, true),
    ('reaction', 100, 2000, true),
    ('ttt', 0, 1, false)
  ) as r(game, lo, hi, lower_better)
  where r.game = p_game;
$$;

/**
 * Save finished games: [{game, score, at}], at most 50 at a time.
 * A result outside its game's limits, or for an unknown game, is skipped.
 */
create function public.record_game_results(p_results jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r jsonb;
  rule record;
  n numeric;
  saved integer := 0;
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) > 50 then
    raise exception 'Send at most 50 results at a time' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p_results) loop
    select * into rule from public.game_rule(r ->> 'game');
    continue when rule.lo is null or jsonb_typeof(r -> 'score') <> 'number';
    n := (r ->> 'score')::numeric;
    continue when n < rule.lo or n > rule.hi or n <> trunc(n);
    insert into public.game_bests as g (user_id, game, best, plays, total)
    values (uid, r ->> 'game', n::bigint, 1, n::bigint)
    on conflict (user_id, game) do update
      set best = case when rule.lower_better then least(g.best, excluded.best) else greatest(g.best, excluded.best) end,
          plays = g.plays + 1,
          total = g.total + excluded.total,
          updated_at = now();
    saved := saved + 1;
  end loop;
  return saved;
end;
$$;

create function public.my_game_bests()
returns setof public.game_bests
language sql
stable
security invoker
set search_path = ''
as $$
  select * from public.game_bests where user_id = (select auth.uid());
$$;

revoke execute on function public.game_rule(text), public.record_game_results(jsonb), public.my_game_bests() from public, anon;
grant execute on function public.record_game_results(jsonb), public.my_game_bests() to authenticated;

-- ---------- Daily challenges ----------
-- One row per student, day and challenge. The puzzles themselves come from the date, so only the
-- outcome is stored. A result can only be saved for today (give or take a day, for time zones).

create table public.daily_results (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('word', 'number', 'logic', 'memory', 'riddle')),
  solved boolean not null,
  tries smallint not null check (tries between 1 and 20),
  created_at timestamptz not null default now(),
  primary key (user_id, day, kind)
);

alter table public.daily_results enable row level security;
create policy "Read own daily results" on public.daily_results for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.daily_results from anon, authenticated;
grant select on public.daily_results to authenticated;

/** Save daily challenge outcomes: [{day, kind, solved, tries}]. The first saved outcome for a day stands. */
create function public.record_daily_results(p_results jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r jsonb;
  d date;
  saved integer := 0;
  n integer;
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) > 20 then
    raise exception 'Send at most 20 results at a time' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p_results) loop
    continue when (r ->> 'day') !~ '^\d{4}-\d{2}-\d{2}$'
      or (r ->> 'kind') not in ('word', 'number', 'logic', 'memory', 'riddle')
      or jsonb_typeof(r -> 'solved') <> 'boolean'
      or jsonb_typeof(r -> 'tries') <> 'number';
    d := (r ->> 'day')::date;
    continue when d < current_date - 1 or d > current_date + 1;
    continue when (r ->> 'tries')::numeric not between 1 and 20 or (r ->> 'tries')::numeric <> trunc((r ->> 'tries')::numeric);
    insert into public.daily_results (user_id, day, kind, solved, tries)
    values (uid, d, r ->> 'kind', (r ->> 'solved')::boolean, (r ->> 'tries')::smallint)
    on conflict do nothing;
    get diagnostics n = row_count;
    saved := saved + n;
  end loop;
  return saved;
end;
$$;

create function public.my_daily_results(p_from date)
returns setof public.daily_results
language sql
stable
security invoker
set search_path = ''
as $$
  select * from public.daily_results where user_id = (select auth.uid()) and day >= p_from order by day;
$$;

revoke execute on function public.record_daily_results(jsonb), public.my_daily_results(date) from public, anon;
grant execute on function public.record_daily_results(jsonb), public.my_daily_results(date) to authenticated;
