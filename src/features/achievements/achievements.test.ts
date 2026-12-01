import { emptyProgress } from '@/features/progress/store'
import { BADGES, badgeStates, factsFrom, markSeen, nextBadge, seenBadges } from './achievements'

describe('badges', () => {
  it('are earned from what the student has done', () => {
    const s = emptyProgress()
    s.lessons = { a: { status: 'completed', lastOpened: 1 }, b: { status: 'in_progress', lastOpened: 2 } }
    s.attempts = [
      { id: '1', unitId: 'eco100', mode: 'quiz', title: 'Q', score: 5, total: 5, finishedAt: 1 },
      { id: '2', unitId: 'eco100', mode: 'quiz', title: 'Q', score: 3, total: 3, finishedAt: 2 },
    ]
    s.focus = [{ id: 'f', unitId: null, label: null, startedAt: 0, endedAt: 3700_000, plannedSeconds: 3600, focusedSeconds: 3700, completed: true }]
    const f = factsFrom(s, { bestStreak: 4, gamesTried: 8, dailySolved: 2 })
    expect(f).toMatchObject({ lessonsDone: 1, quizzes: 2, perfectQuizzes: 1, focusMinutes: 61 })
    const earned = badgeStates(f)
      .filter((b) => b.earned)
      .map((b) => b.id)
    expect(earned.sort()).toEqual(['focus-60', 'games-8', 'lesson-1', 'quiz-1', 'quiz-perfect', 'streak-3'])
  })

  it('suggests the locked badge closest to being earned, and never shows more than the target', () => {
    const states = badgeStates({ lessonsDone: 9, answered: 1000, quizzes: 0, perfectQuizzes: 0, reviews: 0, focusMinutes: 0, notes: 0, highlights: 0, savedLinks: 0, collections: 0, assessments: 0, bestStreak: 0, gamesTried: 0, dailySolved: 0 })
    expect(nextBadge(states)?.id).toBe('lesson-10')
    expect(states.find((b) => b.id === 'answer-500')).toMatchObject({ earned: true, value: 500 })
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length)
  })

  it('remembers which badges were already announced', () => {
    localStorage.clear()
    expect(seenBadges()).toBeNull()
    markSeen(['lesson-1'])
    markSeen(['quiz-1', 'lesson-1'])
    expect([...seenBadges()!].sort()).toEqual(['lesson-1', 'quiz-1'])
  })
})
