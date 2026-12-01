-- Course content: permanent items, insert-only versions, and the releases that group them.
--
-- content_items   one row per unit, week, lesson, question or quiz. Its key (e.g. "eco100.w2.elasticity")
--                 never changes, and student records point at the item id, so they survive every update.
-- content_versions every change adds a new version; old versions are kept forever (rollback, history).
-- content_releases a bundle of new versions that Claude drafts and an admin reviews and publishes.
--
-- Students can only read published items and versions. Nobody can write these tables from the
-- browser; all changes go through the release functions in a later migration.

create type public.content_kind as enum ('unit', 'week', 'lesson', 'question', 'quiz');
create type public.item_status as enum ('draft', 'published', 'archived');
create type public.release_status as enum ('draft', 'in_review', 'changes_requested', 'published', 'rejected', 'failed');
create type public.release_action as enum ('add', 'update', 'remove');
create type public.change_size as enum ('minor', 'major');

-- ---------- Releases ----------
create table public.content_releases (
  id uuid primary key default gen_random_uuid(),
  -- The unit the release is about; null when it spans several units (e.g. the first import).
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 5000),
  revision int not null default 1 check (revision > 0),
  previous_release_id uuid references public.content_releases (id),
  status public.release_status not null default 'draft',
  validation_report jsonb not null default '{}'::jsonb,
  counts jsonb not null default '{}'::jsonb,
  source_files jsonb not null default '[]'::jsonb check (jsonb_typeof(source_files) = 'array'),
  failure_reason text,
  created_by text not null default 'claude',
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  published_at timestamptz
);

create index content_releases_status_idx on public.content_releases (status, created_at desc);

-- ---------- Items ----------
create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  unit_id text not null,
  kind public.content_kind not null,
  key text not null unique check (key ~ '^[a-z0-9]+(\.[a-z0-9-]+)*$'),
  week_number int check (week_number > 0),
  status public.item_status not null default 'draft',
  live_version_id uuid,
  created_at timestamptz not null default now(),
  -- A unit's key is its id; everything else is prefixed with its unit.
  check ((kind = 'unit') = (key = unit_id)),
  check (kind = 'unit' or key like unit_id || '.%'),
  -- Weeks, lessons and questions belong to a week; units and quizzes do not.
  check ((kind in ('week', 'lesson', 'question')) = (week_number is not null)),
  check (status = 'draft' or live_version_id is not null),
  -- Every item belongs to a unit item (a unit row points at itself).
  foreign key (unit_id) references public.content_items (key)
);

create index content_items_unit_idx on public.content_items (unit_id, kind, week_number);

-- ---------- Versions ----------
create table public.content_versions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.content_items (id),
  version int not null check (version > 0),
  release_id uuid not null references public.content_releases (id),
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) < 1048576),
  change_size public.change_size not null default 'minor',
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique (item_id, version),
  unique (id, item_id)
);

create index content_versions_release_idx on public.content_versions (release_id);

-- The live version must be a version of the same item.
alter table public.content_items
  add constraint content_items_live_version_fk
  foreign key (live_version_id, id) references public.content_versions (id, item_id);

-- ---------- What a release changes ----------
create table public.release_items (
  release_id uuid not null references public.content_releases (id),
  item_id uuid not null references public.content_items (id),
  action public.release_action not null,
  -- The new version (null when the item is being removed).
  version_id uuid references public.content_versions (id),
  -- The live version when the draft was made. Publishing refuses if it changed since (a newer release went live).
  base_version_id uuid references public.content_versions (id),
  primary key (release_id, item_id),
  check ((action = 'remove') = (version_id is null)),
  check (action <> 'add' or base_version_id is null)
);

create index release_items_item_idx on public.release_items (item_id);

-- ---------- Review notes and audit log ----------
create table public.review_notes (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.content_releases (id),
  item_id uuid references public.content_items (id),
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 10000),
  created_at timestamptz not null default now()
);

create index review_notes_release_idx on public.review_notes (release_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  actor_label text not null,
  action text not null,
  release_id uuid references public.content_releases (id),
  details jsonb not null default '{}'::jsonb
);

create index audit_log_at_idx on public.audit_log (at desc);

-- ---------- Insert-only guards ----------
-- Content history is never deleted. Versions never change, except being stamped once when published.
create function public.forbid_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% rows are never deleted', tg_table_name using errcode = 'insufficient_privilege';
end;
$$;

create trigger content_items_no_delete before delete on public.content_items
  for each row execute function public.forbid_delete();
create trigger content_versions_no_delete before delete on public.content_versions
  for each row execute function public.forbid_delete();
create trigger content_releases_no_delete before delete on public.content_releases
  for each row execute function public.forbid_delete();
create trigger release_items_no_delete before delete on public.release_items
  for each row execute function public.forbid_delete();
create trigger audit_log_no_delete before delete on public.audit_log
  for each row execute function public.forbid_delete();

create function public.guard_version_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.published_at is null and new.published_at is not null
     and (new.id, new.item_id, new.version, new.release_id, new.body, new.change_size, new.created_at)
         is not distinct from (old.id, old.item_id, old.version, old.release_id, old.body, old.change_size, old.created_at)
  then
    return new;
  end if;
  raise exception 'Content versions cannot be changed; add a new version instead' using errcode = 'insufficient_privilege';
end;
$$;

create trigger content_versions_insert_only before update on public.content_versions
  for each row execute function public.guard_version_update();

create function public.guard_audit_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'The audit log cannot be changed' using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_log_insert_only before update on public.audit_log
  for each row execute function public.guard_audit_update();

-- ---------- Security rules ----------
alter table public.content_items enable row level security;
alter table public.content_versions enable row level security;
alter table public.content_releases enable row level security;
alter table public.release_items enable row level security;
alter table public.review_notes enable row level security;
alter table public.audit_log enable row level security;

create policy "Published items, or everything for admins" on public.content_items
  for select to authenticated
  using (status = 'published' or (select public.is_admin()));

-- Students can read any version that has ever been published (so past quiz answers stay accurate),
-- but only for items that are still published. Admins can read drafts too.
create policy "Published versions, or everything for admins" on public.content_versions
  for select to authenticated
  using (
    (select public.is_admin())
    or (
      published_at is not null
      and exists (select 1 from public.content_items i where i.id = item_id and i.status = 'published')
    )
  );

create policy "Admins read releases" on public.content_releases
  for select to authenticated using ((select public.is_admin()));
create policy "Admins read release items" on public.release_items
  for select to authenticated using ((select public.is_admin()));
create policy "Admins read review notes" on public.review_notes
  for select to authenticated using ((select public.is_admin()));
create policy "Admins read the audit log" on public.audit_log
  for select to authenticated using ((select public.is_admin()));

-- Read access only. There are no insert, update or delete grants for app users on content tables.
revoke all on public.content_items, public.content_versions, public.content_releases,
  public.release_items, public.review_notes, public.audit_log from anon, authenticated;
grant select on public.content_items, public.content_versions, public.content_releases,
  public.release_items, public.review_notes, public.audit_log to authenticated;

-- What the student app reads: each published item with its live version.
create view public.published_content
with (security_invoker = true)
as
select
  i.id as item_id,
  i.key,
  i.kind,
  i.unit_id,
  i.week_number,
  v.id as version_id,
  v.version,
  v.change_size,
  v.published_at,
  v.body
from public.content_items i
join public.content_versions v on v.id = i.live_version_id
where i.status = 'published';

revoke all on public.published_content from anon, authenticated;
grant select on public.published_content to authenticated;

revoke execute on function public.forbid_delete() from public, anon, authenticated;
revoke execute on function public.guard_version_update() from public, anon, authenticated;
revoke execute on function public.guard_audit_update() from public, anon, authenticated;
