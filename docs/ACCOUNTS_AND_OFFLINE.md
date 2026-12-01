# Accounts, progress sync, focus timer and offline mode

## Who can see the site
Wherever accounts are switched on (the live site), every page needs a signed-in account; only the account page is open (`src/features/auth/RequireSignIn.tsx`). This was Sandeepa's choice on 2026-12-01. The database matches it: visitors who are not signed in cannot read any content. A copy of the site without accounts configured (local development) stays open.

Note that the sign-in screen controls the site, not the source files: anyone who can see the GitHub repository can read the content files in it.

## How progress is saved
1. Every study action (opening or completing a lesson, a bookmark, a flashcard mark, a quiz answer, a finished practice run, a focus session) is saved on the device first (`src/features/progress/store.ts`). The site works fully without a connection once the student has signed in on that device.
2. Each action is also added to an outbox. Repeated actions on the same lesson, bookmark or card replace earlier unsent ones.
3. When the student is signed in and online, `src/features/sync/sync.ts` sends the outbox to the database function `apply_progress_ops`, then reads everything back with `my_progress` and merges it in. It runs on sign-in, on reconnect, two seconds after any change, when the tab becomes visible and every five minutes.
4. Actions about content that is not published in Supabase yet come back as `pending` and stay in the outbox until it is.
5. Progress made before signing in is uploaded to the account on first sign-in. Signing out removes progress from the device (it stays in the account) and warns first if the last sync failed.

Both database functions run with the student's own rights, so the "own rows" security rules apply. Publishing content never touches these tables.

## Supabase Auth settings (set once per project, in the Supabase dashboard)
- Authentication → Sign In / Providers → Email: enabled, "Confirm email" on.
- Authentication → URL Configuration → Site URL: the live site address (set in Phase 8, after Vercel is set up).
- Redirect URLs: the live address plus `/account`, and `http://localhost:5173/account` for local testing.

## Making an admin
Admins are made only by a migration, after the person has signed up. Nobody can change a role from the app.

## Focus timer
`src/features/focus/timer.ts`. The running timer is kept on the device and measures real elapsed time, so it survives page changes and reloads. Finished sessions of at least one minute are saved as progress (and synced to `focus_sessions`). Breaks are timed but not counted.

## Offline mode and installing
`vite-plugin-pwa` (see `vite.config.ts`) stores every page, lesson and tool on the device after the first visit, so the whole site works offline. When content comes from Supabase, the last copy of each content request is kept for offline use. Content is read one request per unit and kind (a lesson page reuses its unit's lesson request), so `saveAllForOffline` (`src/features/offline/offline.ts`) stores the whole hub in about 25 requests. It runs once a day by itself while a student is signed in and online, and the Account page has a "Make all units available offline" button. New versions download in the background and the student chooses when to switch ("A new version is ready").
