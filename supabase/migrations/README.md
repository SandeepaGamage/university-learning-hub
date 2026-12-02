# Database migrations

Every schema change is a timestamped SQL file here (`YYYYMMDDHHMMSS_description.sql`). No manual changes in the Supabase dashboard.
Migrations are applied to the development project first and tested, then to production after approval.

| File | What it adds |
| --- | --- |
| `…070000_profiles_and_roles` | `profiles` (one per login, role student/admin), sign-up trigger, `is_admin()` |
| `…070100_content` | `content_items` (permanent keys), `content_versions` (insert-only), `content_releases`, `release_items`, `review_notes`, `audit_log`, the `published_content` view, and read-only security rules |
| `…070200_student_data` | `lesson_progress`, `bookmarks`, `quiz_attempts`, `attempt_answers`, `flashcard_progress`, `learning_events`, `focus_sessions`, each visible only to its owner |
| `…070300_release_functions` | The draft → review → publish workflow and the `content_publisher` role |
| `…070400_foreign_key_indexes` | Indexes for foreign keys |
| `…190000_spaced_repetition` | `personal_decks`, `personal_cards`, `card_schedules`, `card_reviews` (each visible only to its owner), starting schedules made from old "known / still learning" marks (the old rows are kept), and the `apply_flashcard_ops` / `my_flashcards` functions |
| `…200000_notes_and_highlights` | `notes` (title, text, tags, pinned) and `highlights` (lesson key and version, quoted words with context, colour, note), each visible only to its owner, and the `apply_note_ops` / `my_notes` functions |
| `…210000_assessments_and_planner` | `assessments` (dates, what they cover, weight) and `plan_items` (study plan tasks), each visible only to its owner, and the `apply_planner_ops` / `my_planner` functions |
| `…220000_goals_and_activity` | `study_goals` (each change of daily goal, from the day it starts, visible only to its owner), `apply_goal_ops`, and `my_activity` / `my_question_stats`, which count study days and right answers straight from existing records |
| `…230000_library` | `saved_links` (web addresses only, with title, note and tags) and `collections` (named groups that hold references such as `lesson:<key>` or `note:<id>`, never copies), each visible only to its owner, and the `apply_library_ops` / `my_library` functions |
| `…240000_documents` | private Storage bucket `documents` (10 MB a file, safe types only) with folder-per-student rules, the `documents` table (name, type, size, unit, note, tags), and `start_document_upload` / `finish_document_upload` / `my_document_usage`, which keep each student within 100 MB |
| `…250000_account_settings` | private Storage bucket `avatars` (1 MB pictures, at most 3 per student) and `profiles.avatar_path`; `my_data_export` (every row of the student's own data as JSON); `delete_my_account`, which removes the login and all study data, refuses admins, and refuses while the student still has files in Storage |
| `…260000_game_bests` | Break Room: personal bests in `game_bests` (one row per student and game, readable only by its owner, never written directly), `record_game_results`, which checks each game's limits and keeps the better score, and `my_game_bests`; daily challenge outcomes in `daily_results` (today only, first outcome stands) with `record_daily_results` / `my_daily_results` |
| `…270000_game_rooms` | Play with a friend: `game_rooms` (private two-player rooms joined by a 6-character code, readable only by the two players, added to Realtime), with `create_game_room` / `join_game_room` / `get_game_room` / `play_room_move` (checks turn, legality and the move count, works out wins and draws for Tic-Tac-Toe and Connect Four) / `rematch_game_room` / `leave_game_room` / `my_game_rooms`. Rooms untouched for a day are removed. |
| `20261202010000_email_notifications` | Email reminders (off until a student turns them on): `email_settings` (one row per student, read and saved only through `my_email_settings` / `save_email_settings`, which check every value) and `email_log` (one row per email, readable by its own student; at most one daily email per student per day). `email_claim_batch` / `email_claim_test` / `email_mark_result` / `email_unsubscribe` / `email_cron_ok` are for the `email-reminders` Edge Function only (server key). Enables pg_cron and pg_net where available, makes a random schedule secret in the Vault, and schedules `email_kick()` every 15 minutes; it does nothing until the Vault holds `email_project_url`. See `supabase/functions/email-reminders/README.md`. |

## How content gets published

1. Claude (server only, never the browser): `create_draft_release` → `add_release_items` → `submit_release`.
   Nothing is visible to students yet.
2. An admin reviews and calls `publish_release`, `request_release_changes`, `reject_release` or `add_review_note`.
3. `publish_release` checks the person is an admin, then runs `_apply_release` as the `content_publisher` role.
   That role has **no permissions on any student table**, so publishing cannot change or reset progress.
   It switches every item in the release live in one transaction, refuses conflicts (an item changed by a
   newer release) and refuses changes that would leave the site broken (a lesson without its week). On any
   problem nothing changes and the release is marked `failed` with the reason.

Content history is never deleted: versions, releases and the audit log refuse deletes, and a version can't be edited.

## Security notes

- Students read only published content (`published_content`) and only their own rows in student tables.
- No app user can insert, update or delete content directly; there are no grants for it.
- `role` on `profiles` has no update grant. Admins are made only by a migration run by the project owner.
- Supabase's advisor lists the admin functions as "callable by signed-in users". That is intended: each one
  checks `is_admin()` first and refuses everyone else (covered by tests).

## Tests

`supabase/tests/database.test.ts` runs all migrations in an in-memory Postgres (PGlite) with a small
stand-in for Supabase's auth schema, then checks the security rules and a 10-step publishing simulation.
`supabase/tests/migratedContent.test.ts` loads all migrated content as one release and publishes it.
Both run with `npm test`.
