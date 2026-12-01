import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { markSeen, seenBadges, useBadges, type BadgeGroup, type BadgeState } from './achievements'

const GROUPS: BadgeGroup[] = ['Learning', 'Practice', 'Habits', 'Organising', 'Break Room']

function Tile({ b }: { b: BadgeState }) {
  const pct = Math.round((b.value / b.target) * 100)
  return (
    <li className={`flex items-start gap-3 rounded-xl border p-3 ${b.earned ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30' : 'border-slate-200 dark:border-slate-700'}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-2xl ${b.earned ? 'bg-white shadow-sm dark:bg-slate-800' : 'bg-slate-100 grayscale opacity-60 dark:bg-slate-800'}`} aria-hidden>
        {b.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 font-bold">
          {b.title}
          {b.earned && <Icon name="check" className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
          <span className="sr-only">{b.earned ? '(earned)' : '(not earned yet)'}</span>
        </span>
        <span className="block text-xs text-slate-600 dark:text-slate-400">{b.how}</span>
        {!b.earned && b.target > 1 && (
          <span className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <span className="block h-full rounded-full bg-accent-500" style={{ width: `${pct}%` }} />
            </span>
            <span className="tabular-nums">
              {b.value} / {b.target}
            </span>
          </span>
        )}
      </span>
    </li>
  )
}

/** Every badge, earned ones in colour, the rest with how close you are. */
export function BadgesSection() {
  const { states, earned } = useBadges()
  return (
    <section aria-labelledby="badges-heading" className="card mt-4 p-5" id="badges">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <h2 id="badges-heading" className="text-lg font-bold">
          Badges
        </h2>
        <span className="text-sm text-slate-500">
          {earned.length} of {states.length} earned
        </span>
      </div>
      {GROUPS.map((g) => (
        <div key={g} className="mb-4 last:mb-0">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{g}</h3>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {states
              .filter((b) => b.group === g)
              .map((b) => (
                <Tile key={b.id} b={b} />
              ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

/** A one-time message on the dashboard when a badge is earned. */
export function NewBadges() {
  const { earned } = useBadges()
  const [seen, setSeen] = useState(() => seenBadges() ?? new Set<string>())
  const fresh = earned.filter((b) => !seen.has(b.id))
  if (!fresh.length) return null
  const close = () => {
    markSeen(fresh.map((b) => b.id))
    setSeen(new Set([...seen, ...fresh.map((b) => b.id)]))
  }
  const names = fresh.slice(0, 3).map((b) => `${b.emoji} ${b.title}`)
  return (
    <div role="status" className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-white px-4 py-3 dark:border-amber-800 dark:from-amber-950/40 dark:to-slate-900">
      <Icon name="trophy" className="h-6 w-6 shrink-0 text-amber-500" />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-bold">{fresh.length === 1 ? 'New badge earned!' : `${fresh.length} new badges earned!`}</div>
        <div className="text-slate-700 dark:text-slate-300">
          {names.join(', ')}
          {fresh.length > 3 ? ` and ${fresh.length - 3} more` : ''}
        </div>
      </div>
      <Link to="/progress#badges" onClick={close} className="btn-soft shrink-0">
        See badges
      </Link>
      <button type="button" className="rounded-lg p-1 text-slate-500 hover:bg-amber-100 dark:hover:bg-amber-900/40" aria-label="Close" onClick={close}>
        <Icon name="x" className="h-4 w-4" />
      </button>
    </div>
  )
}

/** A small card for the dashboard: badges so far, and the next one to aim for. */
export function BadgeCard() {
  const { earned, states, next } = useBadges()
  return (
    <Link to="/progress#badges" className="card flex items-center gap-3 p-4 transition hover:shadow-md">
      <span className="grid h-9 w-9 shrink-0 place-items-center text-2xl" aria-hidden>
        {next?.emoji ?? '🏆'}
      </span>
      <div className="min-w-0">
        <div className="font-bold">
          {earned.length} of {states.length} badges
        </div>
        <div className="truncate text-xs text-slate-500">{next ? `Next: ${next.title} (${next.value}/${next.target})` : 'You have every badge!'}</div>
      </div>
    </Link>
  )
}
