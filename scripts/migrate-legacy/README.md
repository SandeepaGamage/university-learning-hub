# Legacy content migration

Converts the four original study sites (ECO100, GBU100, ACC100, HRM200) into validated JSON under `content/`.
The original repositories are only read, never changed.

```bash
# folder that contains eco100-study, gbu100-study, acc100-study and hrm200-study (with node_modules installed)
npm run migrate:legacy -- /path/to/legacy
```

Needs Node 22.18+ (it imports a TypeScript file directly).

What it does:
- Bundles each site's content with esbuild and walks the lesson JSX, turning it into lesson blocks
  (`src/content/schema/blocks.ts`). HTML and code are never copied.
- Shared teaching widgets become `core.*` interactives; a unit's own widgets become `<unit>.*`
  interactives. Only their names and JSON settings are stored.
- Questions keep their original option order and answers, get unit-prefixed keys, and keep their old id as `legacyId`.
- Checks every count (lessons, questions, glossary, flashcards, formulas, comparisons) against the
  original site, and that every escaped string reads back as exactly the original text.
- Writes `content/MIGRATION_REPORT.md` and exits with an error on any strict issue or mismatch.

`src/content/content.test.ts` then validates every file, and `src/features/lesson/migratedLessons.test.tsx`
renders every migrated lesson.
