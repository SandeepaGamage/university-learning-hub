import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { usePreferences } from '@/features/preferences/preferences'
import { browserAlert, dismiss, dismissedToday, reminders, type ReminderInput } from './reminders'

/** Today's reminders at the top of the home page. Each one can be closed until tomorrow. */
export function Reminders({ today, input }: { today: string; input: ReminderInput }) {
  const p = usePreferences()
  const [closed, setClosed] = useState(() => dismissedToday(today))
  useEffect(() => {
    setClosed(dismissedToday(today))
  }, [today])
  const all = reminders(p, input)
  const ready = input.cardsLeft !== null
  const key = all.map((r) => r.id).join('|')
  useEffect(() => {
    if (p.browserAlerts && ready) browserAlert(today, all)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.browserAlerts, ready, today, key])

  const shown = all.filter((r) => !closed.has(r.id))
  if (!shown.length) return null
  return (
    <section aria-label="Reminders" className="mb-6 space-y-2">
      {shown.map((r) => (
        <div key={r.id} className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
          <Icon name={r.icon} className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <Link to={r.to} className="min-w-0 flex-1 font-semibold hover:underline">
            {r.text}
          </Link>
          <button
            type="button"
            className="rounded-lg p-1 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/40"
            aria-label={`Hide until tomorrow: ${r.text}`}
            onClick={() => {
              dismiss(today, r.id)
              setClosed(dismissedToday(today))
            }}
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
      ))}
      <p className="text-xs text-slate-500">
        Choose which ones you see in your{' '}
        <Link to="/settings#notifications" className="underline">
          reminder settings
        </Link>
        .
      </p>
    </section>
  )
}
