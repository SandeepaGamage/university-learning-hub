# Launching and running the live site

## Where things live
| What | Development | Live |
|---|---|---|
| Code branch | `development` (and `phase-*` work branches) | `main` |
| Supabase project | `lileqznukdscnepobbje` (Tokyo) | `ulh-prod` `aderzaxcpiypknkcizts` (Mumbai) |
| Hosting | Vercel preview deployments | Vercel production deployment of `main` |

Every migration in `supabase/migrations/` is applied to both projects, in order.

## Vercel settings
- Preview deployments (every pull request) use the **development** Supabase project: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_CONTENT_SOURCE` are set separately for the Preview environment, so testing never touches live student data. The development project allows sign-in redirects back to `https://*-sandeepa6.vercel.app/**`.
- Framework: Vite. Build command `npm run build`, output `dist` (also set in `vercel.json`).
- Environment variables (public values only, never the service-role key):
  - `VITE_SUPABASE_URL` = `https://aderzaxcpiypknkcizts.supabase.co`
  - `VITE_SUPABASE_ANON_KEY` = the project's **publishable** key (Supabase → Project Settings → API Keys)
  - `VITE_CONTENT_SOURCE` = empty until the first content release is published, then `supabase`
- `vercel.json` sends every page to `index.html` (so links like `/units/eco100` work), adds security headers (a Content Security Policy that only allows this site, Google Fonts and Supabase) and caches built files for a year. `npm run preview` sends the same headers.

## Supabase Auth settings (ulh-prod → Authentication → URL Configuration)
- Site URL: the Vercel production address, e.g. `https://university-learning-hub.vercel.app`
- Redirect URLs: that address followed by `/account`, plus `http://localhost:5173/account`

## Making the admin
After the admin has signed up on the live site, a migration sets their role (nobody can do this from the app).

## First content release
Sign in as admin → **Review** → **Check for changes** → name it → **Prepare release** → open it, check, tick the box → **Publish**. Then set `VITE_CONTENT_SOURCE=supabase` in Vercel and redeploy, so students see what the admin publishes.
