import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { useQueries } from '@tanstack/react-query'
import { useProgress } from '@/features/progress/store'
import { contentRepo, useUnits } from '@/data/hooks'

/** A break longer than this gets a gentle "ready to go back?" note. */
export const BREAK_NUDGE_MIN = 15
const KEY = 'ulh-break-start'

/** When this break began. A break ends when the tab is closed or after two hours away. */
export function breakStart(now = Date.now()): number {
  try {
    const at = Number(sessionStorage.getItem(KEY))
    if (at && now - at < 2 * 3600_000) return at
    sessionStorage.setItem(KEY, String(now))
  } catch {
    /* storage blocked: time from now */
  }
  return now
}
export function endBreak() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* nothing to clear */
  }
}

/** Where "Return to study" goes: the lesson opened most recently, or the dashboard. */
export function useStudyLink(): { to: string; label: string } {
  const s = useProgress()
  const units = useUnits().data ?? []
  const lessons = useQueries({ queries: units.map((u) => ({ queryKey: ['lessons', u.id], queryFn: () => contentRepo.listLessons(u.id) })) })
  const recent = Object.entries(s.lessons).sort(([, a], [, b]) => b.lastOpened - a.lastOpened)
  for (const [key] of recent) {
    const i = lessons.findIndex((q) => q.data?.some((l) => l.key === key))
    if (i >= 0) return { to: `/units/${units[i]!.slug}/lessons/${key}`, label: 'Back to your lesson' }
  }
  return { to: '/', label: 'Back to your units' }
}

/** The break timer and the Return to Study button, shown on every Break Room page. */
export function BreakBar() {
  const [start] = useState(() => breakStart())
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(t)
  }, [])
  const mins = Math.max(0, Math.floor((now - start) / 60_000))
  const study = useStudyLink()
  const long = mins >= BREAK_NUDGE_MIN
  return (
    <div
      role="region"
      aria-label="Break"
      className={`mb-6 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm ${long ? 'bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
    >
      <Icon name="clock" className="h-5 w-5 shrink-0" />
      <span className="min-w-[12rem] flex-1" aria-live="polite">
        {long ? `You've been on a break for ${mins} minutes. Ready to get back to it?` : mins < 1 ? 'Break started. A short break helps you remember more.' : `On a break for ${mins} minute${mins === 1 ? '' : 's'}.`}
      </span>
      <Link to={study.to} onClick={endBreak} className="btn-primary">
        <Icon name="book" className="h-4 w-4" /> Return to study
      </Link>
    </div>
  )
}
