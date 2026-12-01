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

## Small urgent fixes
For a one-line correction Claude can also create a draft directly with the server-only functions (`create_draft_release`, `add_release_items`, `submit_release`) through the Supabase connector. It still has to be published by the admin on the review screen.
