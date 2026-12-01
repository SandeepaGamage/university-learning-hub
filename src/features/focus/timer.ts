import { useEffect, useState, useSyncExternalStore } from 'react'
import { newId, progress } from '@/features/progress/store'

/**
 * The focus timer. Its state lives in this device's storage, so it keeps counting while you move
 * between pages or reload, and it measures real elapsed time rather than counting ticks.
 */
export interface FocusTimer {
  id: string
  label: string | null
  unitId: string | null
  plannedSeconds: number
  startedAt: number
  /** Focused time banked before the current run (pauses split runs). */
  bankedMs: number
  /** When the current run started; null while paused. */
  runningSince: number | null
}

const KEY = 'ulh-focus-timer-v1'
export const BREAK = 'Break'
let timer: FocusTimer | null = (() => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as FocusTimer) : null
  } catch {
    return null
  }
})()
let finished: { label: string | null; minutes: number } | null = null
const listeners = new Set<() => void>()
function set(t: FocusTimer | null) {
  timer = t
  try {
    if (t) localStorage.setItem(KEY, JSON.stringify(t))
    else localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
}

export const focusedMs = (t: FocusTimer, now = Date.now()) => t.bankedMs + (t.runningSince ? Math.max(0, now - t.runningSince) : 0)
export const remainingSeconds = (t: FocusTimer, now = Date.now()) => Math.max(0, Math.ceil(t.plannedSeconds - focusedMs(t, now) / 1000))

export const focus = {
  get: () => timer,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  start(minutes: number, opts: { label?: string | null; unitId?: string | null } = {}) {
    const now = Date.now()
    set({ id: newId(), label: opts.label?.trim() || null, unitId: opts.unitId ?? null, plannedSeconds: Math.round(Math.min(240, Math.max(1, minutes)) * 60), startedAt: now, bankedMs: 0, runningSince: now })
  },
  pause() {
    if (timer?.runningSince) set({ ...timer, bankedMs: focusedMs(timer), runningSince: null })
  },
  resume() {
    if (timer && !timer.runningSince) set({ ...timer, runningSince: Date.now() })
  },
  /** End the session and save it (sessions under a minute are not worth recording). */
  stop(now = Date.now()) {
    if (!timer) return null
    const seconds = Math.min(timer.plannedSeconds, Math.round(focusedMs(timer, now) / 1000))
    const completed = seconds >= timer.plannedSeconds
    const record = { id: timer.id, unitId: timer.unitId, label: timer.label, startedAt: timer.startedAt, endedAt: now, plannedSeconds: Math.max(60, timer.plannedSeconds), focusedSeconds: seconds, completed }
    // Breaks are timed but not counted as focus time.
    if (seconds >= 60 && timer.label !== BREAK) progress.recordFocus(record)
    finished = completed && timer.label !== BREAK ? { label: timer.label, minutes: Math.round(seconds / 60) } : null
    set(null)
    return record
  },
  /** The session that just ran to the end, for the "well done" message. */
  finished: () => finished,
  dismissFinished() {
    finished = null
    listeners.forEach((l) => l())
  },
  /** Called every second by the app: ends the session once the planned time is reached. */
  tick(now = Date.now()) {
    if (!timer?.runningSince || remainingSeconds(timer, now) > 0) return false
    const endedAt = Math.min(now, timer.runningSince + (timer.plannedSeconds * 1000 - timer.bankedMs))
    focus.stop(endedAt)
    return true
  },
}

export const useFocusFinished = () => useSyncExternalStore(focus.subscribe, focus.finished, focus.finished)

export const useFocusTimer = () => useSyncExternalStore(focus.subscribe, focus.get, focus.get)

/** Re-render every second while the timer runs. */
export function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const i = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(i)
  }, [active])
  return now
}

export const formatClock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    ;[0, 0.25, 0.5].forEach((t, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = [660, 880, 990][i]
      g.gain.setValueAtTime(0.15, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.4)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.4)
    })
  } catch {
    /* no audio available */
  }
}
