# Email reminders (Edge Function)

Sends each student who turned email reminders on at most one email a day: deadlines, assessments
and their study plan, at their chosen hour in their own time zone. The rules for who gets what live
in the database (`supabase/migrations/20261202010000_email_notifications.sql`) and are tested in
`supabase/tests/email.test.ts`. This function only builds the email (`template.ts`), sends it
through Brevo, and records the result.

## Setting up a project (once for dev, once for live)

1. **Brevo:** a free account, a verified sender address, and an API key (SMTP & API, API Keys).
2. **Secrets** (Supabase dashboard, Edge Functions, Secrets; never in code, GitHub or chat):
   - `BREVO_API_KEY`: the Brevo key
   - `EMAIL_FROM`: the verified sender address
   - `APP_URL` (optional): the site the email links open; defaults to the live site
3. **Migration:** run `20261202010000_email_notifications.sql` in the SQL Editor. It enables pg_cron
   and pg_net, creates a random schedule secret in the Vault, and schedules a call every 15 minutes.
4. **Deploy this function** with JWT verification turned **off** (the schedule and mail apps call it
   without a user sign-in; the function checks the schedule's secret or the student's sign-in itself):
   `supabase functions deploy email-reminders --no-verify-jwt`
5. **Tell the schedule where to call**, in the SQL Editor (the project's own address, not a secret):
   `select vault.create_secret('https://<project-ref>.supabase.co', 'email_project_url');`

Until step 5 the schedule does nothing. To stop all emails at once:
`select cron.unschedule('email-reminders');`

## Calls

| Call | From | Check |
| --- | --- | --- |
| `{"action":"run"}` | the schedule | `Authorization: Bearer <email_cron_secret from the Vault>` |
| `{"action":"test"}` | Settings, "Send me a test email" | the student's sign-in; 3 a day |
| `{"action":"unsubscribe","token":…}` | the /unsubscribe page | the code from the email |
| `POST ?unsubscribe=<code>` | Gmail and other mail apps (one-click) | the code from the email |
