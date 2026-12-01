# Database migrations

Phase 3 adds the Supabase schema here as timestamped SQL files (`YYYYMMDDHHMMSS_description.sql`).

Rules:
- Every schema change is a migration in this folder. No manual changes in the Supabase dashboard.
- Migrations are applied to the development project first, tested, then to production after approval.
- Content tables are insert-only (changes create new versions). Student tables are never written by the publishing functions.
