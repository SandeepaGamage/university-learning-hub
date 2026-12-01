-- Account settings: a profile picture, a copy of all your data, and deleting your own account.
--
-- Profile pictures live in a private Storage bucket, in a folder named after their owner, so only
-- the owner can see them. Each picture gets a new name ("avatar-<time>.webp"), so an old copy is
-- never shown from a cache. At most 3 files may sit in the folder at once (the app deletes the old
-- one after uploading the new one), and each is at most 1 MB.
--
-- Deleting an account removes the login, which removes the profile and every row of study data
-- with it (all student tables use "on delete cascade"). The app deletes the student's files from
-- Storage first; the function refuses while any are left, so no file is ever left behind.
-- Admin accounts cannot be deleted from the app.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

alter table public.profiles add column avatar_path text
  check (avatar_path is null or avatar_path ~ ('^' || id::text || '/avatar-[0-9]{1,16}\.(png|jpg|webp)$'));
grant update (avatar_path) on public.profiles to authenticated;

/** How many pictures are in the student's folder. A function, so the upload rule does not read its own table. */
create function public.my_avatar_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) from storage.objects
  where bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text;
$$;
revoke execute on function public.my_avatar_count() from public, anon;
grant execute on function public.my_avatar_count() to authenticated;

create policy "Read own avatar" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Upload own avatar" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ ('^' || (select auth.uid())::text || '/avatar-[0-9]{1,16}\.(png|jpg|webp)$')
    and public.my_avatar_count() < 3
  );
create policy "Delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

/** Everything the signed-in student has stored, as one JSON object (for "Download my data"). */
create function public.my_data_export()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  result jsonb;
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'exportedAt', now(),
    'profile', (select jsonb_build_object('display_name', p.display_name, 'preferences', p.preferences, 'created_at', p.created_at) from public.profiles p where p.id = uid),
    'lesson_progress', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.lesson_progress t where t.user_id = uid),
    'bookmarks', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.bookmarks t where t.user_id = uid),
    'quiz_attempts', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.quiz_attempts t where t.user_id = uid),
    'attempt_answers', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.attempt_answers t where t.user_id = uid),
    'flashcard_progress', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.flashcard_progress t where t.user_id = uid),
    'learning_events', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.learning_events t where t.user_id = uid),
    'focus_sessions', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.focus_sessions t where t.user_id = uid),
    'personal_decks', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.personal_decks t where t.user_id = uid),
    'personal_cards', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.personal_cards t where t.user_id = uid),
    'card_schedules', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.card_schedules t where t.user_id = uid),
    'card_reviews', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.card_reviews t where t.user_id = uid),
    'notes', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.notes t where t.user_id = uid),
    'highlights', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.highlights t where t.user_id = uid),
    'assessments', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.assessments t where t.user_id = uid),
    'plan_items', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.plan_items t where t.user_id = uid),
    'study_goals', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.study_goals t where t.user_id = uid),
    'saved_links', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.saved_links t where t.user_id = uid),
    'collections', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]') from public.collections t where t.user_id = uid),
    'documents', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'path'), '[]') from public.documents t where t.user_id = uid)
  ) into result;
  return result;
end;
$$;

/**
 * Delete the signed-in student's account and all of their study data. Cannot be undone.
 * Refused for admins, and while the student still has files in Storage (the app removes them first).
 */
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = uid and role = 'admin') then
    raise exception 'Admin accounts cannot be deleted from the app' using errcode = '42501';
  end if;
  if exists (
    select 1 from storage.objects
    where bucket_id in ('documents', 'avatars') and (storage.foldername(name))[1] = uid::text
  ) then
    raise exception 'Your files must be deleted first' using errcode = '55000';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.my_data_export(), public.delete_my_account() from public, anon;
grant execute on function public.my_data_export(), public.delete_my_account() to authenticated;
