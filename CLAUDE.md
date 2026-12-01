# Instructions for Claude working in this repository

This is the University Learning Hub: one React + Supabase platform for all of Sandeepa's university units.
Sandeepa is new to Git, Supabase and Vercel: explain steps simply and never ask for keys or passwords in chat.

## Non-negotiable rules
1. Never publish content directly. Content goes into a draft release; only an admin approval publishes it.
2. Never write, reset or delete student data (profiles, progress, attempts, bookmarks, focus sessions) as part of a content change.
3. Never store HTML or executable code in content. Lessons are blocks validated by `src/content/schema/blocks.ts`; interactives are referenced by registry key with JSON props validated by their own schema.
4. Never commit secrets. The Supabase service-role key, database password and access tokens live only in environment settings.
5. Every schema change is a migration in `supabase/migrations/`.
6. Lecture materials are the source of truth. Label supplementary explanations (`extra` callouts) and generated questions (`source: 'extra'`); flag slide errors with `slide` callouts instead of silently correcting.
7. Keep the four original study-site repositories untouched; they are backups.

## Before pushing
Run `npm run check` (lint, type check, tests, build). Work on a branch and open a pull request into `development`.
