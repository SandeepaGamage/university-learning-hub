import { bestStreak, currentStreak, dayMet, goalFor, level, localActivity, mergeActivity, totals, type Activity } from './activity'
import { emptyProgress, type Goal } from '@/features/progress/store'

const goals: Goal[] = [
  { day: '2026-11-20', kind: 'questions', target: 5 },
  { day: '2026-11-28', kind: 'minutes', target: 30 },
]

describe('goals and streaks', () => {
  it('judges each day by the goal it had at the time', () => {
    expect(goalFor('2026-11-01', goals).kind).toBe('any')
    expect(goalFor('2026-11-25', goals)).toMatchObject({
      kind: 'questions',
      target: 5,
    })
    expect(goalFor('2026-11-28', goals)).toMatchObject({
      kind: 'minutes',
      target: 30,
    })
    expect(dayMet({ q: 5 }, goalFor('2026-11-25', goals))).toBe(true)
    expect(dayMet({ q: 5 }, goalFor('2026-11-29', goals))).toBe(false)
    expect(dayMet({ c: 1 }, goalFor('2026-11-01', goals))).toBe(true)
    expect(dayMet({}, goalFor('2026-11-01', goals))).toBe(false)
  })

  it('a streak is not broken by today until today is over', () => {
    const a: Activity = {
      '2026-11-29': { m: 40 },
      '2026-11-30': { m: 30 },
      '2026-12-01': { m: 10 },
    }
    expect(currentStreak(a, goals, '2026-12-01')).toBe(2)
    a['2026-12-01'] = { m: 31 }
    expect(currentStreak(a, goals, '2026-12-01')).toBe(3)
    // A missed yesterday ends it.
    expect(currentStreak({ '2026-11-29': { m: 40 } }, goals, '2026-12-01')).toBe(0)
  })

  it('best streak counts only days in a row', () => {
    const a: Activity = {
      '2026-11-01': { q: 1 },
      '2026-11-02': { q: 1 },
      '2026-11-03': { q: 1 },
      '2026-11-05': { q: 1 },
      '2026-11-30': { m: 5 },
    }
    expect(bestStreak(a, goals, '2026-12-01')).toBe(3)
    expect(bestStreak({}, goals, '2026-12-01')).toBe(0)
  })
})

describe('activity', () => {
  it('is counted from this device, by day in the student time zone', () => {
    const s = emptyProgress()
    // 20:00 UTC is the next morning in Colombo.
    s.focus = [
      {
        id: 'f',
        unitId: null,
        label: null,
        startedAt: Date.parse('2026-12-01T20:00:00Z'),
        endedAt: 0,
        plannedSeconds: 1500,
        focusedSeconds: 1500,
        completed: true,
      },
    ]
    s.lessons = {
      'eco100.w1.a': {
        status: 'completed',
        lastOpened: 0,
        completedAt: Date.parse('2026-12-01T08:00:00Z'),
      },
      'eco100.w1.b': { status: 'in_progress', lastOpened: 0 },
    }
    s.answers = {
      q1: { correct: true, at: Date.parse('2026-12-01T08:00:00Z') },
    }
    s.reviews = [{ id: 'r', key: 'k', rating: 'good', at: 0, day: '2026-12-01' }]
    expect(localActivity(s, 'Asia/Colombo')).toEqual({
      '2026-12-01': { l: 1, q: 1, c: 1 },
      '2026-12-02': { m: 25 },
    })
  })

  it('takes the larger number when the account and this device differ', () => {
    expect(mergeActivity({ '2026-12-01': { m: 30, q: 4 } }, { '2026-12-01': { q: 2, c: 3 }, '2026-12-02': { l: 1 } })).toEqual({
      '2026-12-01': { m: 30, q: 4, c: 3 },
      '2026-12-02': { l: 1 },
    })
  })

  it('shades and totals', () => {
    expect([0, 1, 14, 15, 30, 90].map((v) => level(v, 'm'))).toEqual([0, 1, 1, 2, 3, 4])
    expect(
      totals(
        {
          '2026-11-30': { m: 10 },
          '2026-12-01': { q: 3 },
          '2026-12-05': { q: 9 },
        },
        '2026-11-30',
        '2026-12-01',
      ),
    ).toEqual({ m: 10, l: 0, q: 3, c: 0, days: 2 })
  })
})
