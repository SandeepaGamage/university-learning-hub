import { addDays, dayKey, daysBetween } from '@/lib/dates'
import type { Goal, GoalKind, ProgressState } from '@/features/progress/store'

/**
 * Study activity per day and the streak and goal rules built on it. Activity is counted only from
 * real study records (focus time, finished lessons, answered questions, flashcard answers), never
 * from just opening the site.
 */

/** What happened on one day: m = minutes focused, l = lessons finished, q = different questions answered, c = flashcard answers. */
export interface DayStats {
  m?: number
  l?: number
  q?: number
  c?: number
}
export type Activity = Record<string, DayStats>
export type Metric = 'm' | 'l' | 'q' | 'c'

/** Until the student picks a goal, any study at all keeps the streak going. */
export const DEFAULT_GOAL: Goal = { day: '0000-01-01', kind: 'any', target: 1 }

export const METRIC_OF: Record<Exclude<GoalKind, 'any'>, Metric> = {
  minutes: 'm',
  lessons: 'l',
  questions: 'q',
  cards: 'c',
}
export const METRIC_LABEL: Record<Metric, { one: string; many: string; title: string }> = {
  m: { one: 'minute focused', many: 'minutes focused', title: 'Focus minutes' },
  l: {
    one: 'lesson finished',
    many: 'lessons finished',
    title: 'Lessons finished',
  },
  q: {
    one: 'question answered',
    many: 'questions answered',
    title: 'Questions answered',
  },
  c: {
    one: 'flashcard reviewed',
    many: 'flashcards reviewed',
    title: 'Flashcards reviewed',
  },
}
export const GOAL_LABEL: Record<GoalKind, string> = {
  any: 'Study something',
  minutes: 'Minutes of focus',
  questions: 'Questions answered',
  cards: 'Flashcards reviewed',
  lessons: 'Lessons finished',
}

/** The goal in force on a day: the latest change made on or before it. */
export function goalFor(day: string, goals: Goal[]): Goal {
  let g = DEFAULT_GOAL
  for (const x of goals) if (x.day <= day) g = x
  return g
}

export const studied = (s: DayStats | undefined) => !!s && ((s.m ?? 0) > 0 || (s.l ?? 0) > 0 || (s.q ?? 0) > 0 || (s.c ?? 0) > 0)

/** How far through the goal a day is: [done, target]. */
export function goalProgress(s: DayStats | undefined, goal: Goal): [number, number] {
  if (goal.kind === 'any') return [studied(s) ? 1 : 0, 1]
  return [s?.[METRIC_OF[goal.kind]] ?? 0, goal.target]
}

export function dayMet(s: DayStats | undefined, goal: Goal): boolean {
  const [done, target] = goalProgress(s, goal)
  return done >= target
}

/**
 * Days in a row with the goal met, ending today. Today still counts as "in progress": if today's
 * goal is not met yet, the streak runs up to yesterday and is not broken.
 */
export function currentStreak(activity: Activity, goals: Goal[], today: string): number {
  let day = dayMet(activity[today], goalFor(today, goals)) ? today : addDays(today, -1)
  let n = 0
  while (dayMet(activity[day], goalFor(day, goals))) {
    n++
    day = addDays(day, -1)
  }
  return n
}

/** The longest run of days with the goal met, among the days given. */
export function bestStreak(activity: Activity, goals: Goal[], today: string): number {
  const days = Object.keys(activity)
    .filter((d) => d <= today)
    .sort()
  if (!days.length) return 0
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of days) {
    if (!dayMet(activity[d], goalFor(d, goals))) {
      run = 0
      prev = d
      continue
    }
    run = prev !== null && daysBetween(prev, d) === 1 && run > 0 ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/**
 * Activity worked out from what this device remembers. Used before the account answers, when
 * signed out, and for changes not sent yet. The device keeps only each question's last answer, so
 * questions are an undercount here; the account has the full history.
 */
export function localActivity(s: ProgressState, tz: string): Activity {
  const out: Activity = {}
  const add = (day: string, k: Metric, v: number) => {
    const d = (out[day] ??= {})
    d[k] = (d[k] ?? 0) + v
  }
  const minutes: Record<string, number> = {}
  for (const f of s.focus) {
    const d = dayKey(f.startedAt, tz)
    minutes[d] = (minutes[d] ?? 0) + f.focusedSeconds
  }
  for (const [d, secs] of Object.entries(minutes)) if (Math.round(secs / 60) > 0) add(d, 'm', Math.round(secs / 60))
  for (const l of Object.values(s.lessons)) if (l.status === 'completed' && l.completedAt) add(dayKey(l.completedAt, tz), 'l', 1)
  for (const a of Object.values(s.answers)) add(dayKey(a.at, tz), 'q', 1)
  for (const r of s.reviews) add(r.day, 'c', 1)
  return out
}

/** The account's numbers, raised to this device's where the device knows more (changes not sent yet). */
export function mergeActivity(server: Activity, local: Activity): Activity {
  const out: Activity = { ...server }
  for (const [d, l] of Object.entries(local)) {
    const s = out[d] ?? {}
    const m: DayStats = { ...s }
    for (const k of ['m', 'l', 'q', 'c'] as Metric[]) {
      const v = Math.max(s[k] ?? 0, l[k] ?? 0)
      if (v > 0) m[k] = v
    }
    out[d] = m
  }
  return out
}

/** Fixed steps for the heatmap shades, so a shade means the same amount all year. */
export const LEVELS: Record<Metric, [number, number, number, number]> = {
  m: [1, 15, 30, 60],
  q: [1, 5, 15, 30],
  c: [1, 10, 25, 50],
  l: [1, 2, 3, 5],
}
export function level(value: number, metric: Metric): 0 | 1 | 2 | 3 | 4 {
  const t = LEVELS[metric]
  return value >= t[3] ? 4 : value >= t[2] ? 3 : value >= t[1] ? 2 : value >= t[0] ? 1 : 0
}

/** Totals for a range of days. */
export function totals(activity: Activity, from: string, to: string) {
  const t = { m: 0, l: 0, q: 0, c: 0, days: 0 }
  for (const [d, s] of Object.entries(activity)) {
    if (d < from || d > to) continue
    t.m += s.m ?? 0
    t.l += s.l ?? 0
    t.q += s.q ?? 0
    t.c += s.c ?? 0
    if (studied(s)) t.days++
  }
  return t
}

/** The heatmap covers 53 weeks ending this week (Monday first); the account is asked for the same range everywhere. */
export function yearRange(today: string): [string, string] {
  const monday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7
  return [addDays(today, -7 * 52 - monday), today]
}

export const UNIT_WORD: Record<Exclude<GoalKind, 'any'>, string> = {
  minutes: 'minutes',
  questions: 'questions',
  cards: 'flashcards',
  lessons: 'lessons',
}
export function goalText(kind: GoalKind, target: number) {
  return kind === 'any' ? 'Study something every day' : `${target} ${kind === 'minutes' ? 'minutes of focus' : UNIT_WORD[kind]} a day`
}
