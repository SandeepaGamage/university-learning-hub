# University Learning Hub

One platform for all of Sandeepa's university units (ECO100, GBU100, ACC100, HRM200, and future units).
Students get one account, one dashboard and synced progress; each unit keeps its own colour, structure and quizzes.
Content is written by Claude from lecture materials and published only after an administrator approves it.

The original per-unit sites (`eco100-study`, `gbu100-study`, `acc100-study`, `hrm200-study`) stay online as backups until this hub is verified.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS · React Router · TanStack Query · Zod · Supabase (Phase 3+) · Vercel

## Commands

```bash
npm install
npm run dev        # local development server
npm run check      # lint + type check + tests + production build (what CI runs)
```

## Project layout

| Path | What lives there |
| --- | --- |
| `src/content/schema/` | Zod schemas for units, weeks, lessons, lesson blocks and questions. Every piece of content is validated against these. |
| `src/content/inline.tsx` | Safe inline formatting (`**bold**`, `*italic*`, links). Never renders raw HTML. |
| `src/features/lesson/BlockRenderer.tsx` | Turns validated lesson blocks into the lesson page. |
| `src/interactives/` | Trusted interactive components and their prop schemas. Lessons reference them by key, e.g. `core.StepDiagram`. |
| `src/design/accents.ts` | Approved unit accent palettes. Units store only the palette name. |
| `src/data/` | Content repository interface. `local/` holds the audited unit structure until Supabase is connected. |
| `supabase/migrations/` | Database schema, security rules and publishing functions. See its README. |
| `supabase/tests/` | Database tests (run in an in-memory Postgres). |
| `content/` | Migrated course content as validated JSON, one folder per unit. |
| `scripts/migrate-legacy/` | The tool that converted the four original study sites. |
| `docs/` | Architecture and workflow notes. |

## More documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Accounts, sync, focus timer and offline mode](docs/ACCOUNTS_AND_OFFLINE.md)
- [How content gets from Claude to students](docs/CONTENT_WORKFLOW.md)
- [Launching and running the live site](docs/LAUNCH.md)

## Plan

The approved audit and architecture plan: https://claude.ai/artifact/2Gv1b2Qu7foPqNKetwRMAR

| Phase | Status |
| --- | --- |
| 1. Audit and plan | Done, approved 1 Dec 2026 |
| 2. Foundation (this code) | In review |
| 3. Database (Supabase) | In review: development database set up |
| 4. Content migration | Conversion tool done; upload waits for the review screen |
| 5. Student experience, interactive library | Not started |
| 6. Accounts, cloud progress, focus timer, offline app | Not started |
| 7. Content review and Claude workflow | Not started |
| 8. Testing and launch on Vercel | Not started |

## Branches

- `main`: production. Changes arrive only through reviewed pull requests.
- `development`: integration branch; every phase merges here first.
- `phase-*` / `feature/*`: work branches, one pull request each.
