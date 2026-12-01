# Architecture (summary)

Full plan with diagrams: https://claude.ai/artifact/2Gv1b2Qu7foPqNKetwRMAR

- **Frontend** (Vercel): React app holding only page design and trusted components. No secrets.
- **Supabase**: Auth (student/admin roles), Postgres with Row Level Security, content tables (insert-only, versioned, grouped into releases), student tables (never touched by publishing), a `publish_release` database function (admins only, one transaction), and an Edge Function that lets Claude upload drafts only.
- **Content blocks**: lessons are arrays of typed blocks (`paragraph`, `heading`, `list`, `callout`, `concept`, `steps`, `formula`, `table`, `collapsible`, `interactive`). Inline text supports a tiny safe markdown subset.
- **Interactives**: registered in `src/interactives/registry.ts`, lazy-loaded, props validated before render. Shared ones use the `core.` prefix; unit-specific ones use the unit code (`eco100.SupplyDemandLab`).
- **Unit identity**: each unit picks an accent palette name from `src/design/accents.ts` and a period label (Week / Topic / Module).
