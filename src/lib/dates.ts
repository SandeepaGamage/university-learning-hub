/**
 * Calendar days in the student's chosen time zone.
 *
 * Streaks, daily goals, due flashcards and deadlines all depend on what "today" means. A day is
 * written as "YYYY-MM-DD" in the student's time zone (a "day key"), so two devices in different
 * places still agree, and daylight-saving changes never make a day 23 or 25 hours "wrong".
 */

export type DateFormat = 'auto' | 'dmy' | 'mdy' | 'ymd'
export type TimeFormat = 'auto' | '12h' | '24h'

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** Every time zone the browser knows, for the settings list. */
export function allTimeZones(): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (k: string) => string[] }
  try {
    const list = intl.supportedValuesOf?.('timeZone')
    if (list?.length) return list.includes('UTC') ? list : ['UTC', ...list]
  } catch {
    /* older browser: fall through */
  }
  return ['UTC', 'Australia/Sydney', 'Australia/Melbourne', 'Australia/Brisbane', 'Australia/Adelaide', 'Australia/Perth', 'Asia/Colombo', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'America/New_York']
}

const partsCache = new Map<string, Intl.DateTimeFormat>()
function partsFormat(tz: string) {
  let f = partsCache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    partsCache.set(tz, f)
  }
  return f
}

/** The wall-clock date and time at `ms` in `tz`. */
function wallClock(ms: number, tz: string) {
  const p: Record<string, number> = {}
  for (const x of partsFormat(tz).formatToParts(new Date(ms))) if (x.type !== 'literal') p[x.type] = Number(x.value)
  return { y: p.year, m: p.month, d: p.day, h: p.hour % 24, min: p.minute, s: p.second }
}

/** How far `tz` is ahead of UTC at the instant `ms`, in milliseconds. */
function offsetAt(ms: number, tz: string) {
  const w = wallClock(ms, tz)
  return Date.UTC(w.y, w.m - 1, w.d, w.h, w.min, w.s) - Math.floor(ms / 1000) * 1000
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** "YYYY-MM-DD" for the calendar day that contains `ms` in `tz`. */
export function dayKey(ms: number, tz: string): string {
  const w = wallClock(ms, tz)
  return `${pad(w.y, 4)}-${pad(w.m)}-${pad(w.d)}`
}

/** The instant a day key starts (local midnight) in `tz`. */
export function dayStart(key: string, tz: string): number {
  const [y, m, d] = key.split('-').map(Number)
  const guess = Date.UTC(y, m - 1, d)
  // Two passes settle the offset even when midnight sits next to a daylight-saving change.
  let t = guess - offsetAt(guess, tz)
  t = guess - offsetAt(t, tz)
  // Where midnight does not exist (a few zones skip it), the day starts at the first instant that is that day.
  if (dayKey(t, tz) !== key) t += 3_600_000
  return t
}

/** The day key `n` calendar days after `key` (negative goes back). */
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

/** Whole calendar days from day `a` to day `b` (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000)
}

const DATE_ORDER: Record<Exclude<DateFormat, 'auto'>, (y: string, m: string, d: string) => string> = {
  dmy: (y, m, d) => `${d}/${m}/${y}`,
  mdy: (y, m, d) => `${m}/${d}/${y}`,
  ymd: (y, m, d) => `${y}-${m}-${d}`,
}

/** A date written the way the student chose ("auto" follows the device's language settings). */
export function formatDate(ms: number, tz: string, format: DateFormat = 'auto'): string {
  if (format === 'auto') return new Intl.DateTimeFormat(undefined, { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' }).format(ms)
  const [y, m, d] = dayKey(ms, tz).split('-')
  return DATE_ORDER[format](y, m, d)
}

/** A time of day written the way the student chose. */
export function formatTime(ms: number, tz: string, format: TimeFormat = 'auto'): string {
  const hour12 = format === 'auto' ? undefined : format === '12h'
  return new Intl.DateTimeFormat(undefined, { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12 }).format(ms)
}

/** A short weekday name ("M", "T"…) for a day key. */
export function weekdayLetter(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, { weekday: 'narrow', timeZone: 'UTC' }).format(Date.UTC(y, m - 1, d))
}
