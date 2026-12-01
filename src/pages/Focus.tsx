import { useState } from 'react'
import { useUnits } from '@/data/hooks'
import { PageHeader, ProgressRing } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { useProgress } from '@/features/progress/store'
import { useDates } from '@/features/preferences/preferences'
import { addDays, weekdayLetter } from '@/lib/dates'
import { BREAK, focus, focusedMs, formatClock, remainingSeconds, useFocusFinished, useFocusTimer, useNow } from '@/features/focus/timer'

const PRESETS = [15, 25, 45, 60]

/** Focus timer: pick a length, study without switching tasks, and see your focus time add up. */
export function Focus() {
  const t = useFocusTimer()
  const finished = useFocusFinished()
  const units = useUnits()
  const { focus: sessions } = useProgress()
  const now = useNow(!!t?.runningSince)
  const [minutes, setMinutes] = useState(25)
  const [label, setLabel] = useState('')
  const [unitId, setUnitId] = useState('')

  const dates = useDates()
  const todayKey = dates.today(now)
  const today = sessions.filter((s) => dates.dayKey(s.startedAt) === todayKey).reduce((n, s) => n + s.focusedSeconds, 0)
  // The last 7 calendar days in the student's time zone (a daylight-saving day is still one bar).
  const days = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(todayKey, i - 6)
    const secs = sessions.filter((s) => dates.dayKey(s.startedAt) === key).reduce((n, s) => n + s.focusedSeconds, 0)
    return { key, mins: Math.round(secs / 60) }
  })
  const maxMins = Math.max(30, ...days.map((d) => d.mins))
  const unitName = (id: string | null) => units.data?.find((u) => u.id === id)?.code

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Focus" title="Focus timer">
        Choose how long to study, put your phone away, and work on one thing until the timer ends. Short breaks between sessions help you remember more.
      </PageHeader>

      {finished && !t && (
        <div role="status" className="card mb-6 flex flex-wrap items-center gap-3 border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
          <Icon name="trophy" className="h-6 w-6 text-emerald-600" />
          <div className="flex-1">
            <div className="font-bold">Session complete: {finished.minutes} minutes of focus.</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">Take a 5 minute break: stand up, stretch, get some water. Then go again.</div>
          </div>
          <button type="button" className="btn-soft" onClick={() => (focus.dismissFinished(), focus.start(5, { label: BREAK }))}>
            Start 5 minute break
          </button>
          <button type="button" className="btn-ghost" onClick={() => focus.dismissFinished()}>
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="card flex flex-col items-center p-6 text-center" aria-label="Timer">
          {t ? (
            <>
              <div className="text-sm font-semibold text-slate-500">
                {t.label ?? 'Focus session'}
                {t.unitId && ` · ${unitName(t.unitId) ?? ''}`}
              </div>
              <div className="my-6">
                <ProgressRing
                  value={(focusedMs(t, now) / 1000 / t.plannedSeconds) * 100}
                  size={220}
                  stroke={14}
                  label={
                    <span className="font-mono text-5xl font-bold tabular-nums" aria-live="off">
                      {formatClock(remainingSeconds(t, now))}
                    </span>
                  }
                />
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {t.runningSince ? (
                  <button type="button" className="btn-primary" onClick={focus.pause}>
                    <Icon name="pause" className="h-4 w-4" /> Pause
                  </button>
                ) : (
                  <button type="button" className="btn-primary" onClick={focus.resume}>
                    <Icon name="play" className="h-4 w-4" /> Resume
                  </button>
                )}
                <button type="button" className="btn-ghost" onClick={() => focus.stop()}>
                  End session
                </button>
              </div>
              <p className="mt-4 text-xs text-slate-500">The timer keeps running if you open a lesson. It shows at the top of every page.</p>
            </>
          ) : (
            <form
              className="w-full max-w-sm space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                focus.dismissFinished()
                focus.start(minutes, { label, unitId: unitId || null })
              }}
            >
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">How long?</legend>
                <div className="grid grid-cols-4 gap-2">
                  {PRESETS.map((m) => (
                    <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)} className={`rounded-xl border px-2 py-3 font-bold transition ${minutes === m ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-950/40 dark:text-accent-200' : 'border-slate-200 hover:border-accent-300 dark:border-slate-700'}`}>
                      {m}
                      <span className="block text-xs font-normal">min</span>
                    </button>
                  ))}
                </div>
                <label className="mt-2 flex items-center justify-center gap-2 text-sm">
                  Or
                  <input type="number" min={1} max={240} className="input !w-20 text-center" value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 1)} aria-label="Minutes" />
                  minutes
                </label>
              </fieldset>
              <label className="block text-left text-sm">
                <span className="mb-1 block font-semibold">What are you working on? (optional)</span>
                <input className="input" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Topic 3 elasticity practice" />
              </label>
              <label className="block text-left text-sm">
                <span className="mb-1 block font-semibold">Unit (optional)</span>
                <select className="input" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                  <option value="">No particular unit</option>
                  {units.data?.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.code} {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="btn-primary w-full justify-center">
                <Icon name="play" className="h-4 w-4" /> Start focusing
              </button>
            </form>
          )}
        </section>

        <aside className="space-y-4">
          <section className="card p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Today</h2>
            <div className="mt-1 text-3xl font-extrabold">
              {Math.round(today / 60)} <span className="text-base font-semibold text-slate-500">min</span>
            </div>
            <div className="mt-4 flex h-24 items-end gap-1.5" role="img" aria-label="Focus minutes for the last 7 days">
              {days.map((d) => (
                <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
                  <div className="w-full rounded-t bg-accent-500/80" style={{ height: `${Math.max(2, (d.mins / maxMins) * 72)}px` }} title={`${d.mins} min`} />
                  <span className="text-[10px] text-slate-500">{weekdayLetter(d.key)}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="card p-5">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-500">Recent sessions</h2>
            {sessions.length === 0 ? (
              <p className="text-sm text-slate-500">Finished sessions appear here.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {sessions.slice(0, 6).map((s) => (
                  <li key={s.id} className="flex justify-between gap-2">
                    <span className="min-w-0 truncate">
                      {s.label ?? 'Focus session'}
                      {s.unitId && <span className="text-slate-500"> · {unitName(s.unitId)}</span>}
                    </span>
                    <span className="shrink-0 font-semibold">{Math.round(s.focusedSeconds / 60)} min</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
