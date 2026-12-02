import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { useAuth } from '@/features/auth/auth'
import { effectiveTimeZone, useStoredPreferences } from '@/features/preferences/preferences'
import { emailApi, hourLabel, LEAD_CHOICES, WEEK_DAYS, type EmailLogRow, type EmailSettings, type EmailSettingsPatch } from './email'

const link = 'font-semibold text-accent-700 underline-offset-2 hover:underline dark:text-accent-300'

/** The Email reminders section of Settings. Everything here is saved to the account straight away. */
export function EmailSettingsPanel({ Toggle }: { Toggle: (p: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => ReactNode }) {
  const { client, session } = useAuth()
  const tz = effectiveTimeZone(useStoredPreferences().prefs)
  const api = useMemo(() => (client ? emailApi(client) : null), [client])
  const [s, setS] = useState<EmailSettings | null>(null)
  const [history, setHistory] = useState<EmailLogRow[]>([])
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    if (!api || !session) return
    let live = true
    api
      .get()
      .then((v) => live && setS(v))
      .catch(() => live && setStatus({ tone: 'error', text: 'Could not load your email settings. Check your connection and reload the page.' }))
    api
      .history()
      .then((h) => live && setHistory(h))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [api, session])

  if (!api || !session)
    return (
      <p className="text-sm text-slate-600 dark:text-slate-400">
        <Link to="/account" className={link}>
          Sign in
        </Link>{' '}
        to get reminder emails.
      </p>
    )
  if (!s)
    return status ? (
      <p role="alert" className="text-sm text-red-700 dark:text-red-300">
        {status.text}
      </p>
    ) : (
      <p className="text-sm text-slate-500">Loading your email settings…</p>
    )

  const save = async (patch: EmailSettingsPatch) => {
    const before = s
    setS({ ...s, ...patch })
    setStatus(null)
    try {
      // The time zone travels with every save, so emails follow the one this device uses.
      setS(await api.save({ ...patch, time_zone: tz }))
      setStatus({ tone: 'ok', text: 'Saved.' })
    } catch (e) {
      setS(before)
      setStatus({ tone: 'error', text: e instanceof Error ? e.message : 'Could not save. Please try again.' })
    }
  }
  const toggleIn = (list: number[], v: number) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v].sort((a, b) => a - b))

  const sendTest = async () => {
    setTesting(true)
    setStatus(null)
    try {
      const to = await api.sendTest()
      setStatus({ tone: 'ok', text: `Test email sent to ${to}. It can take a minute to arrive; check your spam folder too.` })
    } catch (e) {
      setStatus({ tone: 'error', text: e instanceof Error ? e.message : 'The test email could not be sent.' })
    } finally {
      setTesting(false)
      api.history().then(setHistory, () => {})
    }
  }

  return (
    <div className="grid gap-5">
      <Toggle label="Send me reminder emails" hint="Off until you turn it on. At most one email a day, and only when something needs your attention." checked={s.enabled} onChange={(enabled) => void save({ enabled })} />

      {s.enabled && (
        <>
          <fieldset className="grid gap-4 border-t border-slate-200 pt-4 dark:border-slate-700">
            <legend className="sr-only">What to remind me about</legend>
            <Toggle label="Assignments and other deadlines" hint="Assignments, presentations and other deadlines in your Planner." checked={s.deadlines} onChange={(deadlines) => void save({ deadlines })} />
            <Toggle label="Quizzes, tests and exams" hint="Assessment dates in your Planner." checked={s.assessments} onChange={(assessments) => void save({ assessments })} />
            <Toggle label="Study reminders" hint="Today's study plan, unfinished tasks, and your daily goal if it isn't met yet." checked={s.study} onChange={(study) => void save({ study })} />
            {s.study && (
              <div className="ml-4 border-l-2 border-slate-200 pl-4 dark:border-slate-700">
                <Toggle label="Include flashcards due" hint="How many flashcards are waiting for review." checked={s.flashcards} onChange={(flashcards) => void save({ flashcards })} />
              </div>
            )}
          </fieldset>

          {(s.deadlines || s.assessments) && (
            <fieldset>
              <legend className="mb-2 text-sm font-bold">Remind me before a due date</legend>
              <div className="flex flex-wrap gap-2">
                {LEAD_CHOICES.map((c) => {
                  const on = s.lead_days.includes(c.value)
                  const last = on && s.lead_days.length === 1
                  return (
                    <label key={c.value} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${on ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/40' : 'border-slate-300 dark:border-slate-600'} ${last ? 'cursor-not-allowed' : ''}`}>
                      <input type="checkbox" checked={on} disabled={last} onChange={() => void save({ lead_days: toggleIn(s.lead_days, c.value) })} className="accent-[rgb(var(--accent-600))]" />
                      {c.label}
                    </label>
                  )
                })}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Pick at least one. Finished items and past due dates are never included.</p>
            </fieldset>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-bold">Send at</span>
              <select className="input" value={s.remind_hour} onChange={(e) => void save({ remind_hour: Number(e.target.value) })}>
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                Your time zone: {tz.replace(/_/g, ' ')}.{' '}
                <a href="#regional" className={link}>
                  Change
                </a>
              </span>
            </label>
            <div>
              <span className="mb-1 block text-sm font-bold">Sending to</span>
              <p className="break-all text-sm">{s.email ?? 'No email address on your account'}</p>
              <Link to="/account#security" className={`text-xs ${link}`}>
                Change email address
              </Link>
            </div>
          </div>

          {s.study && (
            <fieldset>
              <legend className="mb-2 text-sm font-bold">Study reminder days</legend>
              <div className="flex flex-wrap gap-2">
                {WEEK_DAYS.map((d) => {
                  const on = s.study_days.includes(d.value)
                  const last = on && s.study_days.length === 1
                  return (
                    <label key={d.value} className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm ${on ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/40' : 'border-slate-300 dark:border-slate-600'}`}>
                      <input type="checkbox" aria-label={d.long} checked={on} disabled={last} onChange={() => void save({ study_days: toggleIn(s.study_days, d.value) })} className="accent-[rgb(var(--accent-600))]" />
                      {d.short}
                    </label>
                  )
                })}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Deadline and assessment reminders still come on any day.</p>
            </fieldset>
          )}
        </>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
        <button type="button" className="btn-soft" onClick={() => void sendTest()} disabled={testing}>
          <Icon name="mail" className="h-4 w-4" /> {testing ? 'Sending…' : 'Send me a test email'}
        </button>
        <span className="text-xs text-slate-500 dark:text-slate-400">Up to 3 a day.</span>
      </div>
      {status && (
        <p role={status.tone === 'error' ? 'alert' : 'status'} className={`-mt-2 text-sm ${status.tone === 'error' ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
          {status.text}
        </p>
      )}

      {history.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-bold">Recent emails</h3>
          <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-700">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
                <span>
                  {h.day} · {h.kind === 'test' ? 'Test email' : 'Reminder'}
                </span>
                <span className={h.status === 'failed' ? 'text-red-700 dark:text-red-300' : 'text-slate-500 dark:text-slate-400'}>
                  {h.status === 'sent' ? 'Sent' : h.status === 'sending' ? 'Sending' : `Not delivered${h.error ? `: ${h.error}` : ''}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
