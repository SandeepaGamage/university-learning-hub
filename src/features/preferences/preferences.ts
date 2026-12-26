import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { z } from 'zod'
import { dayKey, dayStart, deviceTimeZone, formatDate, formatTime, isValidTimeZone, type DateFormat, type TimeFormat } from '@/lib/dates'

/**
 * The student's settings. Saved on this device straight away (so they work offline and before
 * signing in) and copied to `profiles.preferences` in their account, so every device matches.
 *
 * Every field falls back to its default when missing or invalid, so an older or newer copy of the
 * app can never break on settings it does not understand. Keys this version does not know are kept
 * untouched when saving to the account.
 */
export const THEMES = ['light', 'dark', 'system'] as const
export type Theme = (typeof THEMES)[number]

export const PreferencesSchema = z.object({
  theme: z.enum(THEMES).catch('system'),
  /** null = follow this device's time zone. */
  timeZone: z
    .string()
    .nullable()
    .catch(null)
    .transform((tz) => (isValidTimeZone(tz) ? tz : null)),
  dateFormat: z.enum(['auto', 'dmy', 'mdy', 'ymd']).catch('auto'),
  timeFormat: z.enum(['auto', '12h', '24h']).catch('auto'),
  /** How many never-seen flashcards Due Today introduces each day. */
  newCardsPerDay: z.number().int().min(0).max(200).catch(20),
  /** Days the study planner may use, as bits: Sunday = 1, Monday = 2 … Saturday = 64. All days by default. */
  studyDays: z.number().int().min(1).max(127).catch(127),
  /** Minutes of study the planner aims for on each study day. */
  planMinutes: z.number().int().min(15).max(600).catch(60),
  /** Reading comfort. Text size scales the whole site. */
  textSize: z.enum(['small', 'normal', 'large', 'xlarge']).catch('normal'),
  font: z.enum(['default', 'serif', 'legible', 'dyslexic']).catch('default'),
  lineSpacing: z.enum(['compact', 'normal', 'relaxed', 'loose']).catch('normal'),
  readingWidth: z.enum(['narrow', 'normal', 'wide']).catch('normal'),
  contrast: z.enum(['normal', 'high']).catch('normal'),
  /** 'system' follows the device's "reduce motion" setting. */
  motion: z.enum(['system', 'reduce', 'full']).catch('system'),
  /** Reminders on the home page (and as a browser alert, if allowed). */
  remindDue: z.boolean().catch(true),
  /** Remind this many days before a test or assignment is due. 0 = no reminder. */
  remindAssessmentDays: z.number().int().min(0).max(14).catch(3),
  remindGoal: z.boolean().catch(true),
  /** Also show reminders as a browser alert once a day, when the hub is opened. */
  browserAlerts: z.boolean().catch(false),
})
export type Preferences = z.infer<typeof PreferencesSchema>
const KNOWN = Object.keys(PreferencesSchema.shape) as (keyof Preferences)[]

export const defaultPreferences = (): Preferences => PreferencesSchema.parse({})
export const parsePreferences = (x: unknown): Preferences => PreferencesSchema.parse(x && typeof x === 'object' ? x : {})

export interface StoredPreferences {
  v: 1
  prefs: Preferences
  /** When the student last changed a setting on this device (ms). */
  updatedAt: number
  /** True while a change made here has not been saved to the account yet. */
  dirty: boolean
}

const KEY = 'ulh-prefs-v1'
const LEGACY_THEME_KEY = 'ulh-theme'

function load(): StoredPreferences {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const x = JSON.parse(raw)
      if (x?.v === 1) return { v: 1, prefs: parsePreferences(x.prefs), updatedAt: Number(x.updatedAt) || 0, dirty: !!x.dirty }
    }
    // Carry over the light/dark choice from the earlier header toggle.
    const old = localStorage.getItem(LEGACY_THEME_KEY)
    if (old === 'dark' || old === 'light') return { v: 1, prefs: { ...defaultPreferences(), theme: old }, updatedAt: 0, dirty: false }
  } catch {
    /* private mode or corrupted data: use defaults */
  }
  return { v: 1, prefs: defaultPreferences(), updatedAt: 0, dirty: false }
}

let stored = load()
const listeners = new Set<() => void>()

function commit(next: StoredPreferences) {
  stored = next
  try {
    localStorage.setItem(KEY, JSON.stringify(stored))
  } catch {
    /* storage full or blocked: keep working in memory */
  }
  listeners.forEach((l) => l())
}

/** What to do after reading the account's copy. */
export type ReconcileResult = 'adopted' | 'push' | 'same'

/**
 * Decide between this device's settings and the account's.
 * A change made on this device that has not been saved yet wins unless the account holds a newer
 * one; otherwise the account wins.
 */
export function reconcile(local: StoredPreferences, server: Record<string, unknown> | null): { next: StoredPreferences; result: ReconcileResult } {
  const serverAt = Number(server?.updatedAt) || 0
  const hasServer = !!server && KNOWN.some((k) => k in server)
  if (local.dirty && (!hasServer || local.updatedAt >= serverAt)) return { next: local, result: 'push' }
  if (!hasServer) return { next: local, result: 'same' }
  const prefs = parsePreferences(server)
  const same = KNOWN.every((k) => prefs[k] === local.prefs[k])
  return { next: { v: 1, prefs, updatedAt: serverAt, dirty: false }, result: same && !local.dirty ? 'same' : 'adopted' }
}

/** The object written to `profiles.preferences`: the account's other keys are kept as they are. */
export function serverBody(server: Record<string, unknown> | null, local: StoredPreferences): Record<string, unknown> {
  return { ...(server ?? {}), ...local.prefs, updatedAt: local.updatedAt }
}

export const preferences = {
  get: () => stored,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  update(patch: Partial<Preferences>) {
    const prefs = parsePreferences({ ...stored.prefs, ...patch })
    commit({ v: 1, prefs, updatedAt: Math.max(Date.now(), stored.updatedAt + 1), dirty: true })
  },
  restoreDefaults() {
    this.update(defaultPreferences())
  },
  /** Apply the account's copy. Returns whether this device's copy should be sent up instead. */
  applyServer(server: Record<string, unknown> | null): ReconcileResult {
    const { next, result } = reconcile(stored, server)
    if (result === 'adopted') commit(next)
    return result
  },
  /** The account accepted the copy changed at `updatedAt`. A newer change stays waiting. */
  markSaved(updatedAt: number) {
    if (stored.updatedAt === updatedAt && stored.dirty) commit({ ...stored, dirty: false })
  },
  /** For tests. */
  reset() {
    commit({ v: 1, prefs: defaultPreferences(), updatedAt: 0, dirty: false })
  },
}

export function useStoredPreferences(): StoredPreferences {
  return useSyncExternalStore(preferences.subscribe, preferences.get, preferences.get)
}
export const usePreferences = (): Preferences => useStoredPreferences().prefs

/** The time zone the app uses for "today", deadlines and streaks. */
export const effectiveTimeZone = (p: Preferences) => p.timeZone ?? deviceTimeZone()

/** Date helpers that follow the student's time zone and formats. */
export function useDates() {
  const p = usePreferences()
  const tz = effectiveTimeZone(p)
  return useMemo(() => datesFor(tz, p.dateFormat, p.timeFormat), [tz, p.dateFormat, p.timeFormat])
}

export function datesFor(tz: string, dateFormat: DateFormat = 'auto', timeFormat: TimeFormat = 'auto') {
  return {
    tz,
    /** Today's day key. */
    today: (now = Date.now()) => dayKey(now, tz),
    dayKey: (ms: number) => dayKey(ms, tz),
    dayStart: (key: string) => dayStart(key, tz),
    /** When today started, in ms. */
    startOfToday: (now = Date.now()) => dayStart(dayKey(now, tz), tz),
    date: (ms: number) => formatDate(ms, tz, dateFormat),
    time: (ms: number) => formatTime(ms, tz, timeFormat),
    dateTime: (ms: number) => `${formatDate(ms, tz, dateFormat)}, ${formatTime(ms, tz, timeFormat)}`,
  }
}

const darkQuery = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null)

/** Whether the page is dark right now, following "system default" when chosen. */
export function useEffectiveDark(theme: Theme): boolean {
  const [systemDark, setSystemDark] = useState(() => !!darkQuery()?.matches)
  useEffect(() => {
    const q = darkQuery()
    if (!q) return
    const on = () => setSystemDark(q.matches)
    q.addEventListener?.('change', on)
    return () => q.removeEventListener?.('change', on)
  }, [])
  return theme === 'dark' || (theme === 'system' && systemDark)
}

/** Keeps the page's light/dark class in step with the setting. */
export function useApplyTheme(): boolean {
  const { theme } = usePreferences()
  const dark = useEffectiveDark(theme)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    // The strip around the phone's clock matches the page.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#08090d' : '#eef1f6')
  }, [dark])
  return dark
}
