-- My Resources documents: students upload their own files (PDFs, pictures, Office files, text).
--
-- Files live in a private Storage bucket, each in a folder named after its owner, so nobody else
-- can list, open or delete them. The `documents` table keeps the name, type, size, unit, note and
-- tags. Limits: 10 MB a file and 100 MB for each student. Only safe file types are accepted
-- (no web pages, scripts or SVG pictures, which can run code in a browser).
--
-- Uploading is two steps, so the space limit cannot be dodged:
--   1. start_document_upload() checks the type and space left and reserves the file's place;
--   2. the app uploads the file to that place (Storage refuses anything not reserved);
--   3. finish_document_upload() reads the real size from Storage and marks the file ready.
-- Until a file is finished it counts as a full 10 MB.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array[
  'application/pdf',
  'image/png', 'image/jpeg', 'image/gif', 'image/webp',
  'text/plain', 'text/markdown', 'text/csv',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create table public.documents (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  unit_id text check (unit_id ~ '^[a-z0-9]+$'),
  -- The file name shown and used when downloading; no folders.
  name text not null check (char_length(trim(name)) between 1 and 200 and name !~ '[/\\]'),
  mime text not null,
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  -- Where the file is in the bucket: "<user id>/<document id>".
  path text not null unique,
  status text not null default 'uploading' check (status in ('uploading', 'ready')),
  note text not null default '' check (char_length(note) <= 2000),
  tags text[] not null default '{}' check (cardinality(tags) <= 10 and char_length(array_to_string(tags, '')) <= 300),
  created_at timestamptz not null default now(),
  edited_at timestamptz not null default now(),
  check (path = user_id::text || '/' || id::text)
);
create index documents_user_idx on public.documents (user_id, created_at desc);

alter table public.documents enable row level security;
create policy "Own rows" on public.documents for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.documents from anon, authenticated;
-- New rows only come from start_document_upload; students may rename, describe, tag or delete.
grant select, delete on public.documents to authenticated;
grant update (name, unit_id, note, tags, edited_at) on public.documents to authenticated;

-- ---------- Storage rules for the documents bucket ----------
create policy "Read own documents" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Upload reserved documents" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.documents d
      -- "objects.name": the documents table has its own name column.
      where d.path = objects.name and d.user_id = (select auth.uid()) and d.status = 'uploading'
    )
  );
create policy "Delete own documents" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

/** The file types students may upload (the same list as the bucket). */
create function public.document_type_allowed(p_mime text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select p_mime = any (allowed_mime_types) from storage.buckets where id = 'documents';
$$;

/** Bytes a student is using: finished files at their real size, unfinished ones at the full 10 MB. */
create function public.my_document_usage()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(case when status = 'ready' then size_bytes else 10485760 end), 0)::bigint
  from public.documents where user_id = (select auth.uid());
$$;

/**
 * Reserve a place for a new file. Returns the path to upload it to.
 * Checks the type, the 10 MB file limit, the 100 MB space limit and the 500 file limit.
 */
create function public.start_document_upload(p_id uuid, p_name text, p_mime text, p_size bigint, p_unit text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sign in to upload files' using errcode = '42501';
  end if;
  if not coalesce(public.document_type_allowed(p_mime), false) then
    raise exception 'This type of file cannot be uploaded' using errcode = '22023';
  end if;
  if p_size is null or p_size < 1 or p_size > 10485760 then
    raise exception 'Files can be at most 10 MB' using errcode = '22023';
  end if;
  -- Reservations nobody finished within a day are given back.
  delete from public.documents where user_id = uid and status = 'uploading' and created_at < now() - interval '1 day';
  if (select count(*) from public.documents where user_id = uid) >= 500 then
    raise exception 'You have reached the limit of 500 files' using errcode = '54000';
  end if;
  if public.my_document_usage() + p_size > 104857600 then
    raise exception 'Not enough space: you can keep up to 100 MB of files' using errcode = '54000';
  end if;
  insert into public.documents (id, user_id, unit_id, name, mime, size_bytes, path)
  values (p_id, uid, nullif(p_unit, ''), trim(p_name), p_mime, p_size, uid::text || '/' || p_id::text);
  return uid::text || '/' || p_id::text;
end;
$$;

/** Mark an uploaded file ready, using the size and type Storage recorded. */
create function public.finish_document_upload(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  doc public.documents;
  meta jsonb;
begin
  select * into doc from public.documents where id = p_id and user_id = uid;
  if doc.id is null then
    raise exception 'File not found' using errcode = 'P0002';
  end if;
  select o.metadata into meta from storage.objects o where o.bucket_id = 'documents' and o.name = doc.path;
  if meta is null then
    raise exception 'The upload has not arrived yet' using errcode = 'P0002';
  end if;
  update public.documents
    set status = 'ready',
        size_bytes = greatest(1, least(10485760, coalesce((meta ->> 'size')::bigint, doc.size_bytes))),
        mime = coalesce(nullif(meta ->> 'mimetype', ''), doc.mime)
    where id = p_id
    returning * into doc;
  return jsonb_build_object('id', doc.id, 'size', doc.size_bytes, 'mime', doc.mime);
end;
$$;

revoke execute on function public.document_type_allowed(text), public.my_document_usage(), public.start_document_upload(uuid, text, text, bigint, text), public.finish_document_upload(uuid) from public, anon;
grant execute on function public.document_type_allowed(text), public.my_document_usage(), public.start_document_upload(uuid, text, text, bigint, text), public.finish_document_upload(uuid) to authenticated;
