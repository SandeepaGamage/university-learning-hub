import { addDays, daysBetween } from '@/lib/dates'
import type { PlanItem } from '@/features/progress/store'

/**
 * The study planner. It uses simple, predictable rules (no AI):
 *
 * 1. Upcoming assessments are planned in date order, the soonest first.
 * 2. For each one, the tasks are: every unread lesson in the weeks it covers (in course order),
 *    then practice questions for that week, and finally a mixed practice session plus a flashcard
 *    review on the last study day before it.
 * 3. Tasks are spread evenly over the study days left before the assessment, without going over
 *    the daily minutes when possible. If there is not enough time, the extra tasks are still placed
 *    and the plan says so.
 * 4. Tasks already done, skipped or added by the student are kept. Only the planner's own unfinished
 *    tasks from today onwards are replaced when the plan is made again.
 */
export const LESSON_MINUTES = 25
export const PRACTICE_MINUTES = 20
export const MIXED_MINUTES = 30
export const FLASHCARD_MINUTES = 15

export interface PlanAssessment {
  id: string
  unit: string
  title: string
  /** The day it is due, in the student's time zone. */
  dueDay: string
  weeks: number[]
}
export interface PlanLesson {
  key: string
  unit: string
  week: number
  title: string
  order: number
  done: boolean
}
export interface PlanSettings {
  today: string
  /** Bits: Sunday = 1, Monday = 2 … Saturday = 64. */
  studyDays: number
  dailyMinutes: number
  /** What a unit calls one of its weeks, e.g. "Topic 2" or "Assessment 2". */
  periodName?: (unit: string, week: number) => string
}
export type NewPlanItem = Omit<PlanItem, 'editedAt'>
export interface PlanResult {
  items: NewPlanItem[]
  /** Assessments that need more time than the daily minutes allow, or have no study days left. */
  tight: { assessment: string; extraMinutes: number; noDays: boolean }[]
}

/** Day of the week for a day key, 0 = Sunday. */
export const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay()
export const isStudyDay = (day: string, mask: number) => (mask & (1 << weekday(day))) !== 0

/** The study days from `from` up to and including `to`. */
export function studyDaysBetween(from: string, to: string, mask: number): string[] {
  const out: string[] = []
  for (let d = from; daysBetween(d, to) >= 0 && out.length < 400; d = addDays(d, 1)) if (isStudyDay(d, mask || 127)) out.push(d)
  return out
}

/** A unique name for what a task covers, so the same lesson is never planned twice. */
export const taskId = (kind: string, unit: string | null, target: string | null) => `${kind}:${unit ?? ''}:${target ?? ''}`

export function makePlan(assessments: PlanAssessment[], lessons: PlanLesson[], existing: Record<string, PlanItem>, s: PlanSettings): PlanResult {
  const label = (u: string, week: number) => s.periodName?.(u, week) ?? `Week ${week}`
  const kept = Object.values(existing).filter((p) => !(p.source === 'auto' && p.status === 'todo' && daysBetween(s.today, p.day) >= 0))
  // Minutes already used on each day by tasks that stay.
  const used = new Map<string, number>()
  for (const p of kept) if (p.status === 'todo') used.set(p.day, (used.get(p.day) ?? 0) + p.minutes)
  // Things already done or planned by the student are not planned again (except mixed practice and flashcards, which can repeat).
  const covered = new Set(kept.filter((p) => p.kind === 'lesson' || p.kind === 'practice').map((p) => taskId(p.kind, p.unit, p.target)))
  const positions = new Map<string, number>()
  const items: NewPlanItem[] = []
  const tight: PlanResult['tight'] = []

  const upcoming = assessments.filter((a) => daysBetween(s.today, a.dueDay) > 0).sort((a, b) => a.dueDay.localeCompare(b.dueDay) || a.title.localeCompare(b.title))
  for (const a of upcoming) {
    let days = studyDaysBetween(s.today, addDays(a.dueDay, -1), s.studyDays)
    const noDays = days.length === 0
    // No study day left before it: use the days left anyway, so nothing is silently dropped.
    if (noDays) days = studyDaysBetween(s.today, addDays(a.dueDay, -1), 127)
    if (!days.length) continue

    type Task = Omit<NewPlanItem, 'day' | 'position'>
    const tasks: Task[] = []
    for (const week of [...a.weeks].sort((x, y) => x - y)) {
      const weekLessons = lessons.filter((l) => l.unit === a.unit && l.week === week).sort((x, y) => x.order - y.order)
      for (const l of weekLessons) {
        const id = taskId('lesson', a.unit, l.key)
        if (l.done || covered.has(id)) continue
        covered.add(id)
        tasks.push({ unit: a.unit, assessment: a.id, kind: 'lesson', target: l.key, title: `Read: ${l.title}`, minutes: LESSON_MINUTES, status: 'todo', source: 'auto' })
      }
      const pid = taskId('practice', a.unit, String(week))
      if (weekLessons.length && !covered.has(pid)) {
        covered.add(pid)
        tasks.push({ unit: a.unit, assessment: a.id, kind: 'practice', target: String(week), title: `Practise ${label(a.unit, week)} questions`, minutes: PRACTICE_MINUTES, status: 'todo', source: 'auto' })
      }
    }
    const last = days[days.length - 1]
    const finals: Task[] = [
      { unit: a.unit, assessment: a.id, kind: 'review', target: a.weeks.join(','), title: `Mixed practice for ${a.title}`, minutes: MIXED_MINUTES, status: 'todo', source: 'auto' },
      { unit: a.unit, assessment: a.id, kind: 'flashcards', target: null, title: 'Review flashcards due today', minutes: FLASHCARD_MINUTES, status: 'todo', source: 'auto' },
    ]

    let over = 0
    const place = (t: Task, day: string) => {
      used.set(day, (used.get(day) ?? 0) + t.minutes)
      const pos = positions.get(day) ?? 0
      positions.set(day, pos + 1)
      items.push({ ...t, day, position: pos })
    }
    // Room for the final session is kept on the last day.
    const finalMinutes = finals.reduce((n, t) => n + t.minutes, 0)
    const room = (day: string) => s.dailyMinutes - (used.get(day) ?? 0) - (day === last ? finalMinutes : 0)
    const spread = days.length > 1 ? days.slice(0, -1) : days
    tasks.forEach((t, i) => {
      const ideal = Math.min(spread.length - 1, Math.floor((i * spread.length) / Math.max(1, tasks.length)))
      // The ideal day if it has room, else the next day with room, else an earlier one, else the ideal day anyway.
      const order = [...spread.slice(ideal), ...spread.slice(0, ideal).reverse(), ...(spread === days ? [] : [last])]
      const day = order.find((d) => room(d) >= t.minutes)
      if (day) place(t, day)
      else {
        over += t.minutes
        place(t, spread[ideal])
      }
    })
    for (const t of finals) {
      if (room(last) + finalMinutes < t.minutes) over += t.minutes
      place(t, last)
    }
    if (over > 0 || noDays) tight.push({ assessment: a.id, extraMinutes: over, noDays })
  }
  return { items, tight }
}

/** Plan tasks to replace when making the plan again: the planner's own unfinished ones from today on. */
export const replaceable = (existing: Record<string, PlanItem>, today: string) =>
  Object.entries(existing)
    .filter(([, p]) => p.source === 'auto' && p.status === 'todo' && daysBetween(today, p.day) >= 0)
    .map(([id]) => id)

/** How ready the student is for an assessment, from real progress only. */
export interface Readiness {
  lessonsDone: number
  lessonsTotal: number
  questionsTried: number
  questionsTotal: number
  /** Of the questions tried, how many were right the last time. */
  questionsRight: number
  /** 0-100: half lessons read, a quarter questions tried, a quarter answered right. */
  score: number
}
export function readiness(lessons: PlanLesson[], questionKeys: string[], answers: Record<string, { correct: boolean }>): Readiness {
  const lessonsDone = lessons.filter((l) => l.done).length
  const tried = questionKeys.filter((k) => answers[k])
  const right = tried.filter((k) => answers[k].correct).length
  const lf = lessons.length ? lessonsDone / lessons.length : 0
  const tf = questionKeys.length ? tried.length / questionKeys.length : 0
  const rf = tried.length ? right / tried.length : 0
  return {
    lessonsDone,
    lessonsTotal: lessons.length,
    questionsTried: tried.length,
    questionsTotal: questionKeys.length,
    questionsRight: right,
    score: Math.round(100 * (0.5 * lf + 0.25 * tf + 0.25 * rf)),
  }
}
export const readinessLabel = (score: number) => (score >= 80 ? 'Well prepared' : score >= 50 ? 'Getting there' : score >= 20 ? 'Started' : 'Not started yet')
