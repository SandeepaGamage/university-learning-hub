import { makePlan, readiness, replaceable, studyDaysBetween, type PlanLesson } from './planner'
import type { PlanItem } from '@/features/progress/store'

const lessons: PlanLesson[] = [1, 2].flatMap((week) => [1, 2, 3].map((i) => ({ key: `eco100.w${week}.l${i}`, unit: 'eco100', week, title: `W${week} lesson ${i}`, order: i, done: false })))
const quiz = { id: 'a1', unit: 'eco100', title: 'Quiz 1', dueDay: '2026-12-11', weeks: [1, 2] }
// 2026-12-01 is a Tuesday.
const settings = { today: '2026-12-01', studyDays: 127, dailyMinutes: 60 }
const item = (p: Partial<PlanItem>): PlanItem => ({ day: '2026-12-01', unit: 'eco100', assessment: 'a1', kind: 'lesson', target: null, title: 't', minutes: 25, status: 'todo', source: 'auto', position: 0, editedAt: 0, ...p })

describe('study planner', () => {
  it('plans every unread lesson, then practice per week, then a final session the day before', () => {
    const { items, tight } = makePlan([quiz], lessons, {}, settings)
    expect(items.filter((i) => i.kind === 'lesson')).toHaveLength(6)
    expect(items.filter((i) => i.kind === 'practice').map((i) => i.target)).toEqual(['1', '2'])
    const last = items.filter((i) => i.kind === 'review' || i.kind === 'flashcards')
    expect(last.map((i) => i.day)).toEqual(['2026-12-10', '2026-12-10'])
    expect(tight).toEqual([])
    // Spread out, in course order: week 1 lessons come before week 1 practice, which comes before week 2 lessons.
    const days = items.filter((i) => i.kind !== 'review' && i.kind !== 'flashcards').map((i) => i.day)
    expect([...days].sort()).toEqual(days)
    expect(new Set(days).size).toBeGreaterThan(4)
    // Every task is before the quiz and no day goes over 60 minutes.
    const perDay = new Map<string, number>()
    for (const i of items) perDay.set(i.day, (perDay.get(i.day) ?? 0) + i.minutes)
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(60)
    expect(items.every((i) => i.day >= '2026-12-01' && i.day < '2026-12-11')).toBe(true)
  })

  it('skips lessons already read, and only uses the chosen study days', () => {
    const read = lessons.map((l, i) => ({ ...l, done: i < 2 }))
    // Monday (2) and Thursday (16) only.
    const { items } = makePlan([quiz], read, {}, { ...settings, studyDays: 2 | 16 })
    expect(items.filter((i) => i.kind === 'lesson')).toHaveLength(4)
    expect(new Set(items.map((i) => new Date(`${i.day}T12:00:00Z`).getUTCDay()))).toEqual(new Set([1, 4]))
  })

  it('says when there is not enough time, but still plans everything', () => {
    const soon = { ...quiz, dueDay: '2026-12-03' }
    const { items, tight } = makePlan([soon], lessons, {}, { ...settings, dailyMinutes: 30 })
    expect(items.filter((i) => i.kind === 'lesson')).toHaveLength(6)
    expect(tight[0].assessment).toBe('a1')
    expect(tight[0].extraMinutes).toBeGreaterThan(0)
  })

  it('keeps done, skipped and the student\'s own tasks, and does not plan them again', () => {
    const existing = {
      done: item({ kind: 'lesson', target: 'eco100.w1.l1', status: 'done', day: '2026-11-30' }),
      mine: item({ kind: 'custom', source: 'manual', title: 'Read textbook ch. 2', minutes: 45, day: '2026-12-02' }),
      old: item({ kind: 'lesson', target: 'eco100.w1.l2', day: '2026-12-05' }),
    }
    expect(replaceable(existing, '2026-12-01')).toEqual(['old'])
    const { items } = makePlan([quiz], lessons, existing, settings)
    const targets = items.map((i) => i.target)
    expect(targets).not.toContain('eco100.w1.l1')
    expect(targets).toContain('eco100.w1.l2')
    // The student's 45 minutes on 2 December leave only 15 minutes there.
    expect(items.filter((i) => i.day === '2026-12-02').reduce((n, i) => n + i.minutes, 0)).toBeLessThanOrEqual(15)
  })

  it('plans the soonest assessment first and never plans the same lesson twice', () => {
    const cumulative = { id: 'a2', unit: 'eco100', title: 'Final exam', dueDay: '2026-12-20', weeks: [1, 2] }
    const { items } = makePlan([cumulative, quiz], lessons, {}, settings)
    expect(items.filter((i) => i.kind === 'lesson').every((i) => i.assessment === 'a1')).toBe(true)
    expect(items.filter((i) => i.assessment === 'a2').map((i) => i.kind)).toEqual(['review', 'flashcards'])
    expect(items.filter((i) => i.kind === 'lesson')).toHaveLength(6)
  })

  it('ignores assessments that are today or past', () => {
    expect(makePlan([{ ...quiz, dueDay: '2026-12-01' }], lessons, {}, settings).items).toEqual([])
  })

  it('lists study days across a month end', () => {
    expect(studyDaysBetween('2026-11-29', '2026-12-02', 127)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'])
  })

  it('readiness comes from lessons read and questions answered', () => {
    const r = readiness(lessons.map((l, i) => ({ ...l, done: i < 3 })), ['q1', 'q2', 'q3', 'q4'], { q1: { correct: true }, q2: { correct: false } })
    expect(r).toEqual({ lessonsDone: 3, lessonsTotal: 6, questionsTried: 2, questionsTotal: 4, questionsRight: 1, score: Math.round(100 * (0.25 + 0.125 + 0.125)) })
    expect(readiness([], [], {}).score).toBe(0)
  })
})
