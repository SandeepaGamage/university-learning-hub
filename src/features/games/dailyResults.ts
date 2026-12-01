import { useEffect, useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '@/features/auth/auth'
import { addDays } from '@/lib/dates'
import { DAILY_KINDS, type DailyKind } from './daily'

/** How each daily challenge went, by day. Saved on the device and to the account. */
export interface DailyOutcome {
  solved: boolean
  tries: number
}
type Days = Record<string, Partial<Record<DailyKind, DailyOutcome>>>
interface Stored {
  v: 1
  days: Days
  pending: { day: string; kind: DailyKind; solved: boolean; tries: number }[]
}

const KEY = 'ulh-daily-v1'
const empty = (): Stored => ({ v: 1, days: {}, pending: [] })
function load(): Stored {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (x?.v === 1 && x.days && Array.isArray(x.pending)) return x
  } catch {
    /* start empty */
  }
  return empty()
}
let stored = load()
const listeners = new Set<() => void>()
function commit(next: Stored) {
  stored = next
  try {
    localStorage.setItem(KEY, JSON.stringify(stored))
  } catch {
    /* keep in memory */
  }
  listeners.forEach((l) => l())
}

/** Days in a row, up to today, with at least one challenge solved. Today not done yet does not break it. */
export function dailyStreak(days: Days, today: string): number {
  const solvedOn = (d: string) => Object.values(days[d] ?? {}).some((o) => o?.solved)
  let day = solvedOn(today) ? today : addDays(today, -1)
  let n = 0
  while (solvedOn(day)) {
    n++
    day = addDays(day, -1)
  }
  return n
}

export const dailyResults = {
  get: () => stored,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  /** Save today's outcome. The first outcome for a challenge stands, like on the server. */
  record(day: string, kind: DailyKind, solved: boolean, tries: number) {
    if (stored.days[day]?.[kind]) return
    const t = Math.max(1, Math.min(20, Math.round(tries)))
    commit({ v: 1, days: { ...stored.days, [day]: { ...stored.days[day], [kind]: { solved, tries: t } } }, pending: [...stored.pending, { day, kind, solved, tries: t }].slice(-100) })
    void flushDaily()
  },
  reset() {
    commit(empty())
  },
}

let client: SupabaseClient | null = null
let busy = false
export async function flushDaily() {
  if (!client || busy) return
  busy = true
  try {
    const sending = stored.pending.slice(0, 20)
    if (sending.length) {
      const { error } = await client.rpc('record_daily_results', { p_results: sending })
      if (!error) commit({ ...stored, pending: stored.pending.slice(sending.length) })
      else if (!/PGRST202|42883|Could not find the function/i.test(`${error.code} ${error.message}`)) return
    }
    const from = addDays(new Date().toISOString().slice(0, 10), -60)
    const { data, error } = await client.rpc('my_daily_results', { p_from: from })
    if (!error && Array.isArray(data)) {
      const days: Days = { ...stored.days }
      for (const r of data as { day: string; kind: DailyKind; solved: boolean; tries: number }[])
        if (DAILY_KINDS.includes(r.kind)) days[r.day] = { ...days[r.day], [r.kind]: { solved: r.solved, tries: r.tries } }
      commit({ ...stored, days })
    }
  } catch {
    /* offline: try again later */
  } finally {
    busy = false
  }
}

export const useDailyResults = () => useSyncExternalStore(dailyResults.subscribe, dailyResults.get, dailyResults.get)

export function useDailySync() {
  const { client: c, session } = useAuth()
  useEffect(() => {
    client = c && session ? c : null
    if (client) void flushDaily()
    return () => {
      client = null
    }
  }, [c, session])
}
