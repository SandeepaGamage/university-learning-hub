import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Callout } from '@/components/ui'
import { useReducedMotion } from '@/lib/useReducedMotion'
import { clock } from './kit'
import { endBreak, useStudyLink } from './BreakBar'

// ---------------------------------------------------------------- Breathing

export const PATTERNS = {
  box: { name: 'Box breathing', steps: [['Breathe in', 4], ['Hold', 4], ['Breathe out', 4], ['Hold', 4]] },
  calm: { name: '4-7-8 calming breath', steps: [['Breathe in', 4], ['Hold', 7], ['Breathe out', 8]] },
  easy: { name: 'Simple slow breathing', steps: [['Breathe in', 4], ['Breathe out', 6]] },
} as const satisfies Record<string, { name: string; steps: readonly (readonly [string, number])[] }>
type PatternId = keyof typeof PATTERNS

/** Which step of the pattern, and how many seconds are left in it, after `t` seconds. */
export function breathAt(pattern: PatternId, t: number): { step: number; label: string; left: number; cycle: number } {
  const steps = PATTERNS[pattern].steps
  const total = steps.reduce((n, [, s]) => n + s, 0)
  const cycle = Math.floor(t / total)
  let r = t % total
  for (let i = 0; i < steps.length; i++) {
    const [label, s] = steps[i]!
    if (r < s) return { step: i, label, left: Math.ceil(s - r), cycle }
    r -= s
  }
  return { step: 0, label: steps[0]![0], left: steps[0]![1], cycle }
}

export function Breathing() {
  const [pattern, setPattern] = useState<PatternId>('box')
  const [rounds, setRounds] = useState(4)
  const [t, setT] = useState<number | null>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (t === null) return
    const id = setInterval(() => setT((x) => (x === null ? x : x + 0.25)), 250)
    return () => clearInterval(id)
  }, [t === null]) // eslint-disable-line react-hooks/exhaustive-deps
  const now = t === null ? null : breathAt(pattern, t)
  const finished = now !== null && now.cycle >= rounds
  useEffect(() => {
    if (finished) setT(null)
  }, [finished])
  const label = now?.label ?? ''
  const big = label === 'Breathe in' || (label === 'Hold' && now?.step === 1)

  return (
    <div className="mx-auto max-w-md text-center">
      {t === null ? (
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Pattern</span>
            <select className="input" value={pattern} onChange={(e) => setPattern(e.target.value as PatternId)}>
              {Object.entries(PATTERNS).map(([id, p]) => (
                <option key={id} value={id}>
                  {p.name} ({p.steps.map(([, s]) => s).join('-')})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Rounds</span>
            <select className="input" value={rounds} onChange={(e) => setRounds(Number(e.target.value))}>
              {[2, 4, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n} rounds (about {Math.round((n * PATTERNS[pattern].steps.reduce((a, [, s]) => a + s, 0)) / 60) || 1} min)
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn-primary w-full justify-center" onClick={() => setT(0)}>
            Start
          </button>
          <p className="text-xs text-slate-500">Sit comfortably, relax your shoulders, and breathe through your nose if you can. Stop if you feel dizzy.</p>
        </div>
      ) : (
        <div>
          <div className="relative mx-auto grid h-64 w-64 place-items-center">
            <div
              aria-hidden
              className="absolute rounded-full bg-sky-200/70 dark:bg-sky-800/50"
              style={{ inset: 0, transform: `scale(${reduce ? 0.85 : big ? 1 : 0.55})`, transition: reduce ? 'none' : `transform ${PATTERNS[pattern].steps[now!.step]![1]}s ease-in-out` }}
            />
            <div className="relative" aria-live="polite">
              <div className="text-2xl font-extrabold">{label}</div>
              <div className="text-4xl font-extrabold tabular-nums">{now!.left}</div>
            </div>
          </div>
          <p className="mt-3 text-sm text-slate-500">
            Round {Math.min(now!.cycle + 1, rounds)} of {rounds}
          </p>
          <button type="button" className="btn-ghost mt-2" onClick={() => setT(null)}>
            Stop
          </button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Break timer

export function BreakTimer() {
  const [mins, setMins] = useState(5)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const [done, setDone] = useState(false)
  const study = useStudyLink()
  useEffect(() => {
    if (endAt === null) return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [endAt])
  const left = endAt === null ? mins * 60_000 : Math.max(0, endAt - now)
  useEffect(() => {
    if (endAt !== null && left === 0) {
      setEndAt(null)
      setDone(true)
      document.title = 'Break over · Learning Hub'
    }
  }, [left, endAt])
  useEffect(() => () => void (document.title = 'Learning Hub'), [])

  return (
    <div className="mx-auto max-w-sm text-center">
      <div className="text-6xl font-extrabold tabular-nums" aria-live="off">
        {clock(left)}
      </div>
      {done ? (
        <div role="status" className="mt-4 rounded-2xl bg-emerald-50 p-4 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
          <div className="font-bold">Break over. Time to get back to it!</div>
          <Link to={study.to} onClick={endBreak} className="btn-primary mt-3">
            {study.label}
          </Link>
        </div>
      ) : endAt === null ? (
        <>
          <div className="mt-4 flex justify-center gap-2" role="group" aria-label="Break length">
            {[5, 10, 15].map((m) => (
              <button key={m} type="button" aria-pressed={mins === m} className={mins === m ? 'btn-primary' : 'btn-soft'} onClick={() => setMins(m)}>
                {m} min
              </button>
            ))}
          </div>
          <button type="button" className="btn-primary mt-4 w-full justify-center" onClick={() => (setDone(false), setNow(Date.now()), setEndAt(Date.now() + mins * 60_000))}>
            Start break
          </button>
        </>
      ) : (
        <button type="button" className="btn-ghost mt-4" onClick={() => setEndAt(null)}>
          Stop timer
        </button>
      )}
      <p className="mt-3 text-xs text-slate-500">Short breaks of 5 to 15 minutes between study sessions help you stay focused. Leave this page open and the tab title will tell you when time is up.</p>
    </div>
  )
}

// ---------------------------------------------------------------- Stretches

export const STRETCHES = [
  { name: 'Neck tilt', seconds: 20, how: 'Sit tall. Slowly tilt your right ear towards your right shoulder, hold, then switch sides halfway.' },
  { name: 'Shoulder rolls', seconds: 20, how: 'Lift your shoulders up to your ears, roll them back and down. Repeat slowly.' },
  { name: 'Upper back stretch', seconds: 20, how: 'Join your hands in front of you, push them forward and round your upper back.' },
  { name: 'Chest opener', seconds: 20, how: 'Join your hands behind your back (or hold the chair), gently lift your chest and squeeze your shoulder blades.' },
  { name: 'Seated twist', seconds: 30, how: 'Sit tall, turn your upper body to the right using the chair back, hold, then switch sides halfway.' },
  { name: 'Wrist and finger stretch', seconds: 20, how: 'Hold one arm out, palm up, and gently pull your fingers back with the other hand. Switch halfway.' },
  { name: 'Stand and reach', seconds: 20, how: 'Stand up, reach both arms over your head as high as is comfortable, and breathe slowly.' },
  { name: 'Eye rest (20-20-20)', seconds: 20, how: 'Look at something at least 6 metres (20 feet) away for 20 seconds to rest your eyes from the screen.' },
] as const

export function Stretches() {
  const [i, setI] = useState<number | null>(null)
  const [left, setLeft] = useState(0)
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  useEffect(() => () => clearInterval(timer.current), [])
  const start = (k: number) => {
    clearInterval(timer.current)
    if (k >= STRETCHES.length) return setI(-1)
    setI(k)
    setLeft(STRETCHES[k]!.seconds)
    timer.current = setInterval(() => setLeft((x) => x - 1), 1000)
  }
  useEffect(() => {
    if (i !== null && i >= 0 && left <= 0) start(i + 1)
  }, [left]) // eslint-disable-line react-hooks/exhaustive-deps
  const cur = i !== null && i >= 0 ? STRETCHES[i] : null

  return (
    <div className="mx-auto max-w-lg">
      <Callout variant="info" title="Move gently">
        <p>These are simple desk stretches. Move slowly and only as far as is comfortable. Stop if anything hurts. This is general wellbeing advice, not medical advice.</p>
      </Callout>
      {cur ? (
        <div className="card mt-4 p-5 text-center" aria-live="polite">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Stretch {i! + 1} of {STRETCHES.length}
          </div>
          <div className="mt-1 text-xl font-extrabold">{cur.name}</div>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{cur.how}</p>
          <div className="mt-3 text-4xl font-extrabold tabular-nums">{left}</div>
          <div className="mt-3 flex justify-center gap-2">
            <button type="button" className="btn-soft" onClick={() => start(i! + 1)}>
              Next
            </button>
            <button type="button" className="btn-ghost" onClick={() => (clearInterval(timer.current), setI(null))}>
              Stop
            </button>
          </div>
        </div>
      ) : (
        <>
          {i === -1 && (
            <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-center font-semibold text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
              All done. Nicely stretched!
            </p>
          )}
          <button type="button" className="btn-primary mt-4 w-full justify-center" onClick={() => start(0)}>
            Start the routine (about {Math.round(STRETCHES.reduce((n, s) => n + s.seconds, 0) / 60)} minutes)
          </button>
          <ol className="mt-4 space-y-2">
            {STRETCHES.map((s, k) => (
              <li key={s.name} className="card p-3">
                <div className="font-bold">
                  {k + 1}. {s.name} <span className="text-xs font-normal text-slate-500">· {s.seconds} s</span>
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">{s.how}</div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
