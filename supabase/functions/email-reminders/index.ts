/**
 * Email reminders: a Supabase Edge Function (runs on Supabase's servers, never in the browser).
 *
 *   {"action":"run"}           every 15 minutes from the database schedule, with the schedule's secret
 *   {"action":"test"}          a signed-in student's "Send me a test email" button
 *   {"action":"unsubscribe"}   the "Turn off all reminder emails" page, with the code from the email
 *   POST ?unsubscribe=<code>   one-click unsubscribe from Gmail and other mail apps
 *
 * Secrets (Supabase dashboard, Edge Functions, Secrets; never in code or GitHub):
 *   BREVO_API_KEY  the email service key        EMAIL_FROM  the verified sender address
 *   APP_URL        optional, the site the links open (default: the live site)
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
 */
import { createClient } from 'npm:@supabase/supabase-js@2'
import { renderEmail, type Job } from './template.ts'

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void }

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const db = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } })
const APP = (Deno.env.get('APP_URL') ?? 'https://university-learning-hub.vercel.app').replace(/\/+$/, '')
const SELF = `${SUPABASE_URL}/functions/v1/email-reminders`
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

/** Send one email through Brevo. Returns the provider's message id, or throws with a readable reason. */
async function send(job: Job): Promise<string> {
  const key = Deno.env.get('BREVO_API_KEY')
  const from = Deno.env.get('EMAIL_FROM')
  if (!key || !from) throw new Error('The email service key or sender address is not set up yet')
  const unsubscribe = `${APP}/unsubscribe?token=${job.unsubscribe_token}`
  const mail = renderEmail(job, { app: APP, unsubscribe })
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'University Learning Hub', email: from },
      to: [{ email: job.email, ...(job.name ? { name: job.name } : {}) }],
      subject: mail.subject,
      htmlContent: mail.html,
      textContent: mail.text,
      headers: {
        'List-Unsubscribe': `<${SELF}?unsubscribe=${job.unsubscribe_token}>, <${unsubscribe}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
      tags: [job.kind === 'test' ? 'test' : 'reminder'],
    }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`Email service said ${res.status}: ${(body as { message?: string }).message ?? res.statusText}`)
  return String((body as { messageId?: string }).messageId ?? '')
}

/** Send one claimed job and record the outcome. */
async function deliver(job: Job): Promise<boolean> {
  try {
    const id = await send(job)
    await db.rpc('email_mark_result', { p_log_id: job.log_id, p_ok: true, p_provider_id: id })
    return true
  } catch (e) {
    await db.rpc('email_mark_result', { p_log_id: job.log_id, p_ok: false, p_error: e instanceof Error ? e.message : String(e) })
    return false
  }
}

async function unsubscribe(token: string | null): Promise<boolean> {
  if (!token || !UUID.test(token)) return false
  const { data, error } = await db.rpc('email_unsubscribe', { p_token: token })
  return !error && data === true
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  const oneClick = new URL(req.url).searchParams.get('unsubscribe')
  if (oneClick !== null) {
    const ok = await unsubscribe(oneClick)
    return new Response(ok ? 'Unsubscribed' : 'Link not recognised', { status: ok ? 200 : 404, headers: cors })
  }

  const body = (await req.json().catch(() => ({}))) as { action?: string; token?: string }
  const bearer = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')

  if (body.action === 'unsubscribe') return json({ ok: await unsubscribe(body.token ?? null) })

  if (body.action === 'test') {
    const { data: who, error } = await db.auth.getUser(bearer)
    if (error || !who.user) return json({ error: 'Sign in first' }, 401)
    const { data: job, error: claimError } = await db.rpc('email_claim_test', { p_user: who.user.id })
    if (claimError) return json({ error: claimError.message }, 429)
    const ok = await deliver(job as Job)
    return json(ok ? { ok: true, email: (job as Job).email } : { error: 'The email could not be sent. Check the delivery history below.' }, ok ? 200 : 502)
  }

  if (body.action === 'run') {
    const { data: allowed } = await db.rpc('email_cron_ok', { p_secret: bearer })
    if (allowed !== true) return json({ error: 'Not allowed' }, 401)
    let sent = 0
    let failed = 0
    // Up to 4 batches of 50 per run; anything left waits for the next run 15 minutes later.
    for (let i = 0; i < 4; i++) {
      const { data: jobs, error } = await db.rpc('email_claim_batch', { p_limit: 50 })
      if (error) return json({ error: error.message, sent, failed }, 500)
      const list = (jobs ?? []) as Job[]
      if (!list.length) break
      for (const job of list) {
        if (await deliver(job)) sent++
        else failed++
      }
    }
    return json({ sent, failed })
  }

  return json({ error: 'Unknown action' }, 400)
})
