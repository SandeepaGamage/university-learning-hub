-- Indexes for foreign keys (Supabase performance advisor). Keeps lookups and deletes fast as data grows.
create index content_items_live_version_idx on public.content_items (live_version_id, id);
create index content_releases_previous_idx on public.content_releases (previous_release_id);
create index content_releases_reviewed_by_idx on public.content_releases (reviewed_by);
create index release_items_version_idx on public.release_items (version_id);
create index release_items_base_version_idx on public.release_items (base_version_id);
create index review_notes_item_idx on public.review_notes (item_id);
create index review_notes_author_idx on public.review_notes (author_id);
create index audit_log_release_idx on public.audit_log (release_id);
create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);
create index bookmarks_item_idx on public.bookmarks (item_id);
create index quiz_attempts_quiz_idx on public.quiz_attempts (quiz_id);
create index attempt_answers_question_idx on public.attempt_answers (question_id);
create index attempt_answers_version_idx on public.attempt_answers (question_version_id);
create index learning_events_item_idx on public.learning_events (item_id);
create index focus_sessions_item_idx on public.focus_sessions (item_id);
