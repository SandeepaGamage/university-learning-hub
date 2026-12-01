-- Students' own notes and lesson highlights.
--
-- A highlight remembers the lesson it is in (key and version), the exact words, a few words before
-- and after, and roughly where it was. When a lesson is updated the app looks for the same words
-- again; if it cannot find them it shows the highlight as "text changed" instead of guessing.
--
-- Changes are made on the device first and sent here as small actions, like the rest of progress.
-- When two devices edit the same note, the later edit wins. Nothing existing is changed.

create table public.notes (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  lesson_key text check (char_length(lesson_key) between 1 and 200),
  title text not null check (char_length(trim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 20000),
  tags text[] not null default '{}' check (cardinality(tags) <= 10 and char_length(array_to_string(tags, '')) <= 300),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  -- When the student last changed it (from their device), so the newest edit wins.
  edited_at timestamptz not null default now()
);
create index notes_user_idx on public.notes (user_id, edited_at desc);

create table public.highlights (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  lesson_key text not null check (char_length(lesson_key) between 1 and 200),
  lesson_version int not null check (lesson_version > 0),
  -- Which top-level block the highlight starts in, and roughly where in the lesson text (hints only).
  block int not null default 0 check (block between 0 and 10000),
  pos int not null default 0 check (pos between 0 and 10000000),
  quote text not null check (char_length(quote) between 1 and 2000),
  prefix text not null default '' check (char_length(prefix) <= 64),
  suffix text not null default '' check (char_length(suffix) <= 64),
  -- 'none' is a section bookmark: a saved place without a colour.
  color text not null check (color in ('yellow', 'green', 'blue', 'pink', 'none')),
  note text not null default '' check (char_length(note) <= 5000),
  created_at timestamptz not null default now(),
  edited_at timestamptz not null default now()
);
create index highlights_user_idx on public.highlights (user_id, lesson_key);

-- ---------- Security rules: each student sees and changes only their own rows ----------
alter table public.notes enable row level security;
alter table public.highlights enable row level security;
create policy "Own rows" on public.notes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows" on public.highlights for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.notes, public.highlights from anon, authenticated;
grant select, insert, update, delete on public.notes, public.highlights to authenticated;

/**
 * Apply a batch of note and highlight actions for the signed-in student.
 * ops: [{ "id": "<device id>", "type": "note" | "highlight", "key": "<note or highlight id>", "at": "...", ... , "deleted"?: true }]
 * Returns { "applied": [ids], "pending": [] }, the same shape as apply_progress_ops.
 */
create function public.apply_note_ops(ops jsonb)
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
    raise exception 'Sign in to save notes' using errcode = '42501';
  end if;
  if jsonb_typeof(ops) <> 'array' or jsonb_array_length(ops) > 500 then
    raise exception 'ops must be an array of at most 500 actions' using errcode = '22023';
  end if;

  for op in select * from jsonb_array_elements(ops) loop
    ts := least(coalesce((op ->> 'at')::timestamptz, now()), now());
    k := (op ->> 'key')::uuid;

    case op ->> 'type'
      when 'note' then
        if (op ->> 'deleted')::boolean then
          delete from public.notes where id = k and user_id = uid;
        else
          if not exists (select 1 from public.notes where id = k)
             and (select count(*) from public.notes where user_id = uid) >= 5000 then
            raise exception 'You have reached the limit of 5000 notes' using errcode = '54000';
          end if;
          insert into public.notes (id, user_id, unit_id, lesson_key, title, body, tags, pinned, created_at, edited_at)
          values (k, uid, nullif(op ->> 'unit', ''), nullif(op ->> 'lesson', ''), op ->> 'title', coalesce(op ->> 'body', ''),
            coalesce((select array_agg(t) from jsonb_array_elements_text(coalesce(op -> 'tags', '[]'::jsonb)) t), '{}'),
            coalesce((op ->> 'pinned')::boolean, false), ts, ts)
          on conflict (id) do update
            set unit_id = excluded.unit_id, lesson_key = excluded.lesson_key, title = excluded.title, body = excluded.body,
                tags = excluded.tags, pinned = excluded.pinned, edited_at = excluded.edited_at
            where public.notes.edited_at <= excluded.edited_at;
        end if;

      when 'highlight' then
        if (op ->> 'deleted')::boolean then
          delete from public.highlights where id = k and user_id = uid;
        else
          if not exists (select 1 from public.highlights where id = k)
             and (select count(*) from public.highlights where user_id = uid) >= 10000 then
            raise exception 'You have reached the limit of 10000 highlights' using errcode = '54000';
          end if;
          insert into public.highlights (id, user_id, unit_id, lesson_key, lesson_version, block, pos, quote, prefix, suffix, color, note, created_at, edited_at)
          values (k, uid, nullif(op ->> 'unit', ''), op ->> 'lesson', (op ->> 'version')::int, coalesce((op ->> 'block')::int, 0),
            coalesce((op ->> 'pos')::int, 0), op ->> 'quote', coalesce(op ->> 'prefix', ''), coalesce(op ->> 'suffix', ''),
            op ->> 'color', coalesce(op ->> 'note', ''), ts, ts)
          on conflict (id) do update
            -- The place in the lesson never moves; only the colour and the note change.
            set color = excluded.color, note = excluded.note, edited_at = excluded.edited_at
            where public.highlights.edited_at <= excluded.edited_at;
        end if;

      else
        raise exception 'Unknown note action %', op ->> 'type' using errcode = '22023';
    end case;

    applied := applied || to_jsonb(op ->> 'id');
  end loop;

  return jsonb_build_object('applied', applied, 'pending', '[]'::jsonb);
end;
$$;

/** The signed-in student's notes and highlights, keyed the way the app stores them. */
create function public.my_notes()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'notes', coalesce((
      select jsonb_object_agg(id, jsonb_build_object(
        'unit', unit_id, 'lesson', lesson_key, 'title', title, 'body', body, 'tags', to_jsonb(tags), 'pinned', pinned,
        'createdAt', (extract(epoch from created_at) * 1000)::bigint, 'editedAt', (extract(epoch from edited_at) * 1000)::bigint))
      from public.notes where user_id = (select auth.uid())), '{}'::jsonb),
    'highlights', coalesce((
      select jsonb_object_agg(id, jsonb_build_object(
        'unit', unit_id, 'lesson', lesson_key, 'version', lesson_version, 'block', block, 'pos', pos,
        'quote', quote, 'prefix', prefix, 'suffix', suffix, 'color', color, 'note', note,
        'createdAt', (extract(epoch from created_at) * 1000)::bigint, 'editedAt', (extract(epoch from edited_at) * 1000)::bigint))
      from public.highlights where user_id = (select auth.uid())), '{}'::jsonb)
  );
$$;

revoke execute on function public.apply_note_ops(jsonb), public.my_notes() from public, anon;
grant execute on function public.apply_note_ops(jsonb), public.my_notes() to authenticated;
