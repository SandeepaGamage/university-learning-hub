/**
 * Email reminders, from the app's side: read and save the student's email settings, show what was
 * sent, ask for a test email, and turn emails off from the link in an email. The emails themselves
 * are sent by the `email-reminders` Edge Function on Supabase's servers.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

export type EmailSettings = {
  enabled: boolean
  deadlines: boolean
  assessments: boolean
  study: boolean
  flashcards: boolean
  lead_days: number[]
  remind_hour: number
  study_days: number[]
  time_zone: string
  email: string | null
  updated_at: string | null
}
export type EmailSettingsPatch = Partial<Omit<EmailSettings, 'email' | 'updated_at'>>
export type EmailLogRow = { id: number; day: string; kind: 'daily' | 'test'; status: 'sending' | 'sent' | 'failed' | 'skipped'; error: string | null; created_at: string }

/** The choices offered for "days before", in the order shown. */
export const LEAD_CHOICES = [
  { value: 7, label: '1 week before' },
  { value: 3, label: '3 days before' },
  { value: 1, label: '1 day before' },
  { value: 0, label: 'On the day' },
] as const
/** Monday = 1 ... Sunday = 7, as the database stores them. */
export const WEEK_DAYS = [
  { value: 1, short: 'Mon', long: 'Monday' },
  { value: 2, short: 'Tue', long: 'Tuesday' },
  { value: 3, short: 'Wed', long: 'Wednesday' },
  { value: 4, short: 'Thu', long: 'Thursday' },
  { value: 5, short: 'Fri', long: 'Friday' },
  { value: 6, short: 'Sat', long: 'Saturday' },
  { value: 7, short: 'Sun', long: 'Sunday' },
] as const

/** "7:00 am", "12:00 pm" for an hour of the day. */
export function hourLabel(h: number): string {
  const suffix = h < 12 ? 'am' : 'pm'
  const twelve = h % 12 === 0 ? 12 : h % 12
  return `${twelve}:00 ${suffix}`
}

/** Readable text for a failed call, including the message an Edge Function sent back. */
async function reason(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context
  if (ctx && typeof ctx.json === 'function') {
    const body = await ctx.json().catch(() => null)
    if (body && typeof body.error === 'string') return body.error
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export function emailApi(db: SupabaseClient) {
  return {
    async get(): Promise<EmailSettings> {
      const { data, error } = await db.rpc('my_email_settings')
      if (error) throw new Error(error.message)
      return data as EmailSettings
    },
    async save(patch: EmailSettingsPatch): Promise<EmailSettings> {
      const { data, error } = await db.rpc('save_email_settings', { p: patch })
      if (error) throw new Error(error.message)
      return data as EmailSettings
    },
    async history(limit = 5): Promise<EmailLogRow[]> {
      const { data, error } = await db.from('email_log').select('id, day, kind, status, error, created_at').neq('status', 'skipped').order('created_at', { ascending: false }).limit(limit)
      if (error) throw new Error(error.message)
      return (data ?? []) as EmailLogRow[]
    },
    /** Send a test email now. Resolves with the address it went to. */
    async sendTest(): Promise<string> {
      const { data, error } = await db.functions.invoke('email-reminders', { body: { action: 'test' } })
      if (error) throw new Error(await reason(error))
      return (data as { email?: string }).email ?? ''
    },
    /** Turn reminder emails off with the code from an email's link. True when the code matched. */
    async unsubscribe(token: string): Promise<boolean> {
      const { data, error } = await db.functions.invoke('email-reminders', { body: { action: 'unsubscribe', token } })
      if (error) throw new Error(await reason(error))
      return (data as { ok?: boolean }).ok === true
    },
  }
}
