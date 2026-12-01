-- My Resources library: saved web links and collections.
--
-- Saved lessons and questions reuse the existing bookmarks table, and mistakes come from answers
-- already saved, so nothing is copied. Only two kinds of data are new:
--   * saved_links: web pages the student wants to keep (a URL, a title, an optional note and tags);
--   * collections: named groups the student puts things in. Each entry is a reference such as
--     "lesson:eco100.w1.scarcity", "question:eco100.t1-w1", "note:<id>", "link:<id>" or "doc:<id>",
--     so the collection never holds a second copy of anything.
--
-- Changes are made on the device first and sent here as small actions; the later edit wins.

create table public.saved_links (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  -- Only ordinary web addresses, never javascript: or data: links.
  url text not null check (char_length(url) <= 2000 and url ~* '^https?://[^\s]+$'),
  title text not null check (char_length(trim(title)) between 1 and 200),
  note text not null default '' check (char_length(note) <= 2000),
  tags text[] not null default '{}' check (cardinality(tags) <= 10 and char_length(array_to_string(tags, '')) <= 300),
  created_at timestamptz not null default now(),
  edited_at timestamptz not null default now()
);
create index saved_links_user_idx on public.saved_links (user_id, edited_at desc);

create table public.collections (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  items text[] not null default '{}' check (
    cardinality(items) <= 500
    and array_to_string(items, ' ') ~ '^((lesson|question|note|link|doc):[A-Za-z0-9._-]{1,200}( |$))*$'
  ),
  created_at timestamptz not null default now(),
  edited_at timestamptz not null default now()
);
create index collections_user_idx on public.collections (user_id, edited_at desc);

-- ---------- Security rules: each student sees and changes only their own rows ----------
alter table public.saved_links enable row level security;
alter table public.collections enable row level security;
create policy "Own rows" on public.saved_links for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own rows" on public.collections for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.saved_links, public.collections from anon, authenticated;
grant select, insert, update, delete on public.saved_links, public.collections to authenticated;

/**
 * Apply a batch of library actions for the signed-in student.
 * ops: [{ "id": "<device id>", "type": "link" | "collection", "key": "<link or collection id>", "at": "...", ..., "deleted"?: true }]
 * Returns { "applied": [ids], "pending": [] }, the same shape as apply_progress_ops.
 */
create function public.apply_library_ops(ops jsonb)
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
    raise exception 'Sign in to save your library' using errcode = '42501';
  end if;
  if jsonb_typeof(ops) <> 'array' or jsonb_array_length(ops) > 500 then
    raise exception 'ops must be an array of at most 500 actions' using errcode = '22023';
  end if;

  for op in select * from jsonb_array_elements(ops) loop
    ts := least(coalesce((op ->> 'at')::timestamptz, now()), now());
    k := (op ->> 'key')::uuid;

    case op ->> 'type'
      when 'link' then
        if (op ->> 'deleted')::boolean then
          delete from public.saved_links where id = k and user_id = uid;
        else
          if not exists (select 1 from public.saved_links where id = k)
             and (select count(*) from public.saved_links where user_id = uid) >= 2000 then
            raise exception 'You have reached the limit of 2000 saved links' using errcode = '54000';
          end if;
          insert into public.saved_links (id, user_id, unit_id, url, title, note, tags, created_at, edited_at)
          values (k, uid, nullif(op ->> 'unit', ''), op ->> 'url', op ->> 'title', coalesce(op ->> 'note', ''),
            coalesce((select array_agg(t) from jsonb_array_elements_text(coalesce(op -> 'tags', '[]'::jsonb)) t), '{}'), ts, ts)
          on conflict (id) do update
            set unit_id = excluded.unit_id, url = excluded.url, title = excluded.title, note = excluded.note,
                tags = excluded.tags, edited_at = excluded.edited_at
            where public.saved_links.edited_at <= excluded.edited_at;
        end if;

      when 'collection' then
        if (op ->> 'deleted')::boolean then
          delete from public.collections where id = k and user_id = uid;
        else
          if not exists (select 1 from public.collections where id = k)
             and (select count(*) from public.collections where user_id = uid) >= 200 then
            raise exception 'You have reached the limit of 200 collections' using errcode = '54000';
          end if;
          insert into public.collections (id, user_id, name, description, items, created_at, edited_at)
          values (k, uid, op ->> 'name', coalesce(op ->> 'description', ''),
            coalesce((select array_agg(t) from jsonb_array_elements_text(coalesce(op -> 'items', '[]'::jsonb)) t), '{}'), ts, ts)
          on conflict (id) do update
            set name = excluded.name, description = excluded.description, items = excluded.items, edited_at = excluded.edited_at
            where public.collections.edited_at <= excluded.edited_at;
        end if;

      else
        raise exception 'Unknown library action %', op ->> 'type' using errcode = '22023';
    end case;

    applied := applied || to_jsonb(op ->> 'id');
  end loop;

  return jsonb_build_object('applied', applied, 'pending', '[]'::jsonb);
end;
$$;

/** The signed-in student's saved links and collections, keyed the way the app stores them. */
create function public.my_library()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'links', coalesce((
      select jsonb_object_agg(id, jsonb_build_object(
        'unit', unit_id, 'url', url, 'title', title, 'note', note, 'tags', to_jsonb(tags),
        'createdAt', (extract(epoch from created_at) * 1000)::bigint, 'editedAt', (extract(epoch from edited_at) * 1000)::bigint))
      from public.saved_links where user_id = (select auth.uid())), '{}'::jsonb),
    'collections', coalesce((
      select jsonb_object_agg(id, jsonb_build_object(
        'name', name, 'description', description, 'items', to_jsonb(items),
        'createdAt', (extract(epoch from created_at) * 1000)::bigint, 'editedAt', (extract(epoch from edited_at) * 1000)::bigint))
      from public.collections where user_id = (select auth.uid())), '{}'::jsonb)
  );
$$;

revoke execute on function public.apply_library_ops(jsonb), public.my_library() from public, anon;
grant execute on function public.apply_library_ops(jsonb), public.my_library() to authenticated;
