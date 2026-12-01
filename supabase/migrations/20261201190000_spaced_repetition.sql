-- Spaced repetition for flashcards, and students' own flashcard decks.
--
-- The app works out each card's next review on the device (so reviewing works offline) and sends
-- every rating here as a small action. Each rating has its own id made on the device, so sending it
-- twice (a refresh, a dropped connection) never counts it twice. When two devices review the same
-- card, the later review wins.
--
-- Nothing existing is changed or deleted. The old "known / still learning" marks stay in
-- flashcard_progress; this migration only reads them once to give those cards a starting schedule.

-- ---------- Students' own decks and cards ----------
create table public.personal_decks (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index personal_decks_user_idx on public.personal_decks (user_id);

create table public.personal_cards (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  deck_id uuid not null references public.personal_decks (id) on delete cascade,
  front text not null check (char_length(trim(front)) between 1 and 1000),
  back text not null check (char_length(trim(back)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index personal_cards_user_idx on public.personal_cards (user_id);
create index personal_cards_deck_idx on public.personal_cards (deck_id);

-- ---------- Each student's schedule for each card ----------
-- card_key is a built-in card key (e.g. "eco100.w2.term-elasticity") or "p.<personal card id>".
create table public.card_schedules (
  user_id uuid not null references public.profiles (id) on delete cascade,
  card_key text not null check (char_length(card_key) between 1 and 200),
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  state text not null check (state in ('learning', 'review', 'relearning')),
  due_at timestamptz not null,
  interval_days numeric(7, 2) not null default 0 check (interval_days between 0 and 36500),
  ease numeric(4, 2) not null default 2.5 check (ease between 1.3 and 5),
  reps int not null default 0 check (reps >= 0),
  lapses int not null default 0 check (lapses >= 0),
  step int not null default 0 check (step between 0 and 10),
  last_reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_key)
);
create index card_schedules_due_idx on public.card_schedules (user_id, due_at);

-- ---------- Every rating, kept as history ----------
create table public.card_reviews (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  card_key text not null check (char_length(card_key) between 1 and 200),
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  rating text not null check (rating in ('again', 'hard', 'good', 'easy')),
  reviewed_at timestamptz not null,
  -- The calendar day of the review in the student's own time zone, for "done today" and streaks.
  review_day date not null,
  interval_before numeric(7, 2),
  interval_after numeric(7, 2),
  check (review_day between (reviewed_at at time zone 'UTC')::date - 1 and (reviewed_at at time zone 'UTC')::date + 1)
);
create index card_reviews_user_idx on public.card_reviews (user_id, reviewed_at desc);
create index card_reviews_day_idx on public.card_reviews (user_id, review_day);

create trigger personal_decks_touch before update on public.personal_decks
  for each row execute function public.touch_updated_at();
create trigger personal_cards_touch before update on public.personal_cards
  for each row execute function public.touch_updated_at();
create trigger card_schedules_touch before update on public.card_schedules
  for each row execute function public.touch_updated_at();

-- ---------- Security rules: each student sees and changes only their own rows ----------
alter table public.personal_decks enable row level security;
alter table public.personal_cards enable row level security;
alter table public.card_schedules enable row level security;
alter table public.card_reviews enable row level security;

create policy "Own rows" on public.personal_decks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows" on public.card_schedules for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows" on public.card_reviews for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- A card must also go into one of the student's own decks.
create policy "Own rows" on public.personal_cards for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.personal_decks d where d.id = deck_id and d.user_id = (select auth.uid()))
  );

revoke all on public.personal_decks, public.personal_cards, public.card_schedules, public.card_reviews from anon, authenticated;
grant select, insert, update, delete on public.personal_decks, public.personal_cards, public.card_schedules to authenticated;
-- Review history is add-only from the app.
grant select, insert on public.card_reviews to authenticated;

-- ---------- Starting schedules from the old "known / still learning" marks ----------
-- "Still learning" cards are due straight away; "I know this" cards come back in 3 days.
insert into public.card_schedules (user_id, card_key, unit_id, state, due_at, interval_days, ease, reps)
select user_id, card_key, unit_id,
  case when status = 'known' then 'review' else 'learning' end,
  case when status = 'known' then now() + interval '3 days' else now() end,
  case when status = 'known' then 3 else 0 end,
  2.5,
  case when status = 'known' then 1 else 0 end
from public.flashcard_progress
on conflict do nothing;

/**
 * Apply a batch of flashcard actions for the signed-in student.
 * ops: [{ "id": "<device id>", "type": "review" | "deck" | "pcard", "key": "...", ... }]
 * Returns { "applied": [ids], "pending": [] }, the same shape as apply_progress_ops.
 * Runs with the caller's own rights, so the "own rows" rules above always apply.
 */
create function public.apply_flashcard_ops(ops jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  op jsonb;
  s jsonb;
  applied jsonb := '[]'::jsonb;
  ts timestamptz;
begin
  if uid is null then
    raise exception 'Sign in to save progress' using errcode = '42501';
  end if;
  if jsonb_typeof(ops) <> 'array' or jsonb_array_length(ops) > 500 then
    raise exception 'ops must be an array of at most 500 actions' using errcode = '22023';
  end if;

  for op in select * from jsonb_array_elements(ops) loop
    ts := least(coalesce((op ->> 'at')::timestamptz, now()), now());

    case op ->> 'type'
      when 'review' then
        s := op -> 's';
        if jsonb_typeof(s) <> 'object' then
          raise exception 'A review needs the new schedule' using errcode = '22023';
        end if;
        insert into public.card_reviews (id, user_id, card_key, unit_id, rating, reviewed_at, review_day, interval_before, interval_after)
        values ((op ->> 'id')::uuid, uid, op ->> 'key', nullif(op ->> 'unit', ''), op ->> 'rating', ts, (op ->> 'day')::date,
          (op ->> 'before')::numeric, (s ->> 'interval')::numeric)
        on conflict (id) do nothing;
        -- The newest review of a card decides its schedule, whichever device sends first.
        insert into public.card_schedules (user_id, card_key, unit_id, state, due_at, interval_days, ease, reps, lapses, step, last_reviewed_at)
        values (uid, op ->> 'key', nullif(op ->> 'unit', ''), s ->> 'state', least((s ->> 'due')::timestamptz, now() + interval '100 years'),
          (s ->> 'interval')::numeric, (s ->> 'ease')::numeric, (s ->> 'reps')::int, (s ->> 'lapses')::int, (s ->> 'step')::int, ts)
        on conflict (user_id, card_key) do update
          set state = excluded.state, due_at = excluded.due_at, interval_days = excluded.interval_days, ease = excluded.ease,
              reps = excluded.reps, lapses = excluded.lapses, step = excluded.step, last_reviewed_at = excluded.last_reviewed_at,
              unit_id = excluded.unit_id
          where public.card_schedules.last_reviewed_at is null or public.card_schedules.last_reviewed_at <= excluded.last_reviewed_at;

      when 'deck' then
        if (op ->> 'deleted')::boolean then
          -- Removes the deck and its cards; their schedules go too. Review history is kept.
          delete from public.card_schedules
          where user_id = uid and card_key in (select 'p.' || c.id from public.personal_cards c where c.deck_id = (op ->> 'key')::uuid and c.user_id = uid);
          delete from public.personal_decks where id = (op ->> 'key')::uuid and user_id = uid;
        else
          insert into public.personal_decks (id, user_id, unit_id, name)
          values ((op ->> 'key')::uuid, uid, nullif(op ->> 'unit', ''), op ->> 'name')
          on conflict (id) do update set name = excluded.name, unit_id = excluded.unit_id;
        end if;

      when 'pcard' then
        if (op ->> 'deleted')::boolean then
          delete from public.card_schedules where user_id = uid and card_key = 'p.' || (op ->> 'key');
          delete from public.personal_cards where id = (op ->> 'key')::uuid and user_id = uid;
        else
          insert into public.personal_cards (id, user_id, deck_id, front, back)
          values ((op ->> 'key')::uuid, uid, (op ->> 'deck')::uuid, op ->> 'front', op ->> 'back')
          on conflict (id) do update set deck_id = excluded.deck_id, front = excluded.front, back = excluded.back;
        end if;

      else
        raise exception 'Unknown flashcard action %', op ->> 'type' using errcode = '22023';
    end case;

    applied := applied || to_jsonb(op ->> 'id');
  end loop;

  return jsonb_build_object('applied', applied, 'pending', '[]'::jsonb);
end;
$$;

/** The signed-in student's card schedules, recent reviews and own decks, keyed the way the app stores them. */
create function public.my_flashcards()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'schedules', coalesce((
      select jsonb_object_agg(card_key, jsonb_build_object(
        'state', state, 'due', (extract(epoch from due_at) * 1000)::bigint, 'interval', interval_days, 'ease', ease,
        'reps', reps, 'lapses', lapses, 'step', step, 'last', (extract(epoch from last_reviewed_at) * 1000)::bigint))
      from public.card_schedules where user_id = (select auth.uid())), '{}'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(x order by (x ->> 'at')::bigint desc) from (
        select jsonb_build_object('id', id, 'key', card_key, 'rating', rating,
          'at', (extract(epoch from reviewed_at) * 1000)::bigint, 'day', to_char(review_day, 'YYYY-MM-DD')) as x
        from public.card_reviews
        where user_id = (select auth.uid()) and reviewed_at > now() - interval '60 days'
        order by reviewed_at desc limit 2000) t), '[]'::jsonb),
    'decks', coalesce((
      select jsonb_object_agg(id, jsonb_build_object('name', name, 'unit', unit_id, 'createdAt', (extract(epoch from created_at) * 1000)::bigint))
      from public.personal_decks where user_id = (select auth.uid())), '{}'::jsonb),
    'pcards', coalesce((
      select jsonb_object_agg(id, jsonb_build_object('deck', deck_id, 'front', front, 'back', back, 'createdAt', (extract(epoch from created_at) * 1000)::bigint))
      from public.personal_cards where user_id = (select auth.uid())), '{}'::jsonb)
  );
$$;

revoke execute on function public.apply_flashcard_ops(jsonb), public.my_flashcards() from public, anon;
grant execute on function public.apply_flashcard_ops(jsonb), public.my_flashcards() to authenticated;
