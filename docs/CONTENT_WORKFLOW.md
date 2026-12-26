# How content gets from Claude to students

Nothing reaches students without the admin pressing **Publish** on the review screen (`/admin`).

1. **Claude writes the change in the repository.** Lessons, questions, glossary terms and the rest live in `content/<unit>/` as JSON validated by the schemas in `src/content/schema/`. Supplementary explanations use `extra` callouts, generated questions use `source: 'extra'`, and slide errors are flagged with `slide` callouts.
2. **The change is checked in a pull request** into `development` (`npm run check` runs schema, render and database tests on it).
3. **Once the code is live, the admin opens Review → "Check for changes".** The screen compares the content files shipped with the site against what students currently see (`published_content`) and lists only the differences: new, changed and removed items per unit.
4. **"Prepare release"** uploads those differences as one draft release (`admin_stage_release`, in parts of up to 150 items) and sends it for review. If the upload is interrupted, the half-made draft is discarded automatically.
5. **The admin reviews the release.** Each item shows "What changed" (field by field, before and after), the new version as students will see it, and the current version. Notes can be added to single items.
6. **The admin decides:**
   - **Publish** (after ticking "I have checked these changes"): `publish_release` makes every change live in one step. It runs as the `content_publisher` role, which has no access to student tables, so progress, scores and bookmarks are never touched. If anything fails, nothing changes and the release is marked "Publishing failed" with the reason.
   - **Request changes** (a note is required): Claude reads the notes, fixes the content in a new pull request, and a new revision is staged.
   - **Reject**: the release is closed and nothing in it goes live.

Every version is kept forever (`content_versions` is insert-only), and every step is recorded in `audit_log`, shown as the release's History.

## How a lesson is built
Every lesson follows the same order, so a complete beginner always knows where they are. `src/content/content.test.ts` checks it.

1. **Before you start** (`info` callout, only when needed): links to the lessons this one depends on.
2. **Start here: the easy version (not from the slides)** (`extra` callout): a short everyday story, then a paragraph starting "**In plain words:**".
3. **Worked example** (`example` with `extra: true`), when the lecture content has none of its own.
4. **Quick question** (`core.Predict`): one easy question with feedback on every option. Vary the position of the right answer.
5. **The lecture content**, complete and in the lecture's wording.
6. **In short** (`tip` callout): two or three points, at the end.

Every question names the lesson to reread in `reviseLessonKey`, and every lesson has at least one easy question of its own (`source: 'extra'`, `difficulty: 'easy'`), so the check at the end starts easy and builds up to quiz level. Glossary words are marked in the lesson automatically.

## Small urgent fixes
For a one-line correction Claude can also create a draft directly with the server-only functions (`create_draft_release`, `add_release_items`, `submit_release`) through the Supabase connector. It still has to be published by the admin on the review screen.
