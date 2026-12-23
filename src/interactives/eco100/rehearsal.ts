import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { escapeInline } from '@/content/inlineParse'

/**
 * Presentation practice kept on this device only: speaker names (other people's names never leave
 * it), checklist ticks and past rehearsal times.
 */
const KEY = 'ulh.eco100.presentation.v1'
const Schema = z.object({
  prev: z.string().catch(''),
  next: z.string().catch(''),
  ticks: z.record(z.boolean()).catch({}),
  runs: z.array(z.object({ at: z.number(), seconds: z.number(), notes: z.string() })).catch([]),
})
export type Practice = z.infer<typeof Schema>

function load(): Practice {
  let raw: unknown = {}
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    /* private mode or damaged data: start empty */
  }
  return Schema.parse(raw && typeof raw === 'object' ? raw : {})
}
let state = load()
const listeners = new Set<() => void>()

export const practice = {
  get: () => state,
  set(change: Partial<Practice>) {
    state = { ...state, ...change }
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* private mode: kept until the page closes */
    }
    listeners.forEach((l) => l())
  },
  tick: (id: string, on: boolean) => practice.set({ ticks: { ...state.ticks, [id]: on } }),
  addRun: (seconds: number, notes: string) => practice.set({ runs: [...state.runs, { at: Date.now(), seconds, notes }].slice(-20) }),
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const usePractice = () => useSyncExternalStore(subscribe, practice.get)

/** Puts the saved speaker names into a script line. Names are escaped so they always show literally. */
export const withNames = (text: string, p: Pick<Practice, 'prev' | 'next'>) =>
  text.replaceAll('{prev}', () => escapeInline(p.prev.trim() || '[previous speaker]')).replaceAll('{next}', () => escapeInline(p.next.trim() || '[next speaker]'))

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** A short comment on a finished run, compared with the target time. */
export const paceComment = (seconds: number, target: number) =>
  seconds > target + 30 ? 'A little long. Shorten slide 9 first.' : seconds < target - 60 ? 'Quite fast. Pause after each number.' : 'Good pace.'
