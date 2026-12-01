import { useMemo } from 'react'
import type { ProgressState } from '@/features/progress/store'
import { useProgress } from '@/features/progress/store'
import { bestStreak, currentStreak, yearRange } from '@/features/insights/activity'
import { useActivity } from '@/features/insights/useInsights'
import { useDates } from '@/features/preferences/preferences'
import { useGames } from '@/features/games/games'
import { useDailyResults } from '@/features/games/dailyResults'

/**
 * Badges. Each one is worked out from what the student has already done, so nothing new is
 * stored and they appear on every device. Only "which badges have I already seen" is kept on the
 * device, to show a "new badge" message once.
 */
export interface Facts {
  lessonsDone: number
  answered: number
  quizzes: number
  perfectQuizzes: number
  reviews: number
  focusMinutes: number
  notes: number
  highlights: number
  savedLinks: number
  collections: number
  assessments: number
  bestStreak: number
  gamesTried: number
  dailySolved: number
}

export type BadgeGroup = 'Learning' | 'Practice' | 'Habits' | 'Organising' | 'Break Room'
export interface Badge {
  id: string
  group: BadgeGroup
  emoji: string
  title: string
  /** How to earn it, in plain words. */
  how: string
  fact: keyof Facts
  target: number
}

const b = (id: string, group: BadgeGroup, emoji: string, title: string, how: string, fact: keyof Facts, target: number): Badge => ({ id, group, emoji, title, how, fact, target })

export const BADGES: Badge[] = [
  b('lesson-1', 'Learning', '📖', 'First steps', 'Finish your first lesson.', 'lessonsDone', 1),
  b('lesson-10', 'Learning', '📚', 'Bookworm', 'Finish 10 lessons.', 'lessonsDone', 10),
  b('lesson-50', 'Learning', '🎓', 'Scholar', 'Finish 50 lessons.', 'lessonsDone', 50),
  b('answer-100', 'Practice', '✍️', 'Question crusher', 'Answer 100 practice questions.', 'answered', 100),
  b('answer-500', 'Practice', '🏋️', 'Exam ready', 'Answer 500 practice questions.', 'answered', 500),
  b('quiz-1', 'Practice', '📝', 'Quiz starter', 'Finish a practice quiz.', 'quizzes', 1),
  b('quiz-perfect', 'Practice', '💯', 'Full marks', 'Get every question right in a practice quiz of 5 or more.', 'perfectQuizzes', 1),
  b('review-50', 'Practice', '🃏', 'Card shark', 'Review 50 flashcards.', 'reviews', 50),
  b('review-500', 'Practice', '🧠', 'Memory master', 'Review 500 flashcards.', 'reviews', 500),
  b('focus-60', 'Habits', '⏱️', 'In the zone', 'Spend 60 minutes in focus sessions.', 'focusMinutes', 60),
  b('focus-600', 'Habits', '🔥', 'Deep worker', 'Spend 10 hours in focus sessions.', 'focusMinutes', 600),
  b('streak-3', 'Habits', '🌱', 'Getting going', 'Meet your daily goal 3 days in a row.', 'bestStreak', 3),
  b('streak-7', 'Habits', '🌿', 'One week strong', 'Meet your daily goal 7 days in a row.', 'bestStreak', 7),
  b('streak-30', 'Habits', '🌳', 'Unstoppable', 'Meet your daily goal 30 days in a row.', 'bestStreak', 30),
  b('notes-5', 'Organising', '🗒️', 'Note taker', 'Write 5 notes.', 'notes', 5),
  b('highlight-10', 'Organising', '🖍️', 'Highlighter', 'Highlight 10 passages in lessons.', 'highlights', 10),
  b('collection-1', 'Organising', '🗂️', 'Collector', 'Make a collection in My Resources.', 'collections', 1),
  b('link-5', 'Organising', '🔗', 'Researcher', 'Save 5 useful web links.', 'savedLinks', 5),
  b('plan-1', 'Organising', '📅', 'Planner', 'Add a test or assignment date to your planner.', 'assessments', 1),
  b('games-8', 'Break Room', '🎮', 'Explorer', 'Try all 8 Break Room games.', 'gamesTried', 8),
  b('daily-10', 'Break Room', '🧩', 'Puzzler', 'Solve 10 daily challenges.', 'dailySolved', 10),
]

export function factsFrom(s: ProgressState, extra: { bestStreak: number; gamesTried: number; dailySolved: number }): Facts {
  return {
    lessonsDone: Object.values(s.lessons).filter((l) => l.status === 'completed').length,
    answered: Object.keys(s.answers).length,
    quizzes: s.attempts.length,
    perfectQuizzes: s.attempts.filter((a) => a.total >= 5 && a.score === a.total).length,
    reviews: Object.values(s.schedules).reduce((n, c) => n + (c.reps || 0), 0),
    focusMinutes: Math.floor(s.focus.reduce((n, f) => n + f.focusedSeconds, 0) / 60),
    notes: Object.keys(s.notes).length,
    highlights: Object.keys(s.highlights).length,
    savedLinks: Object.keys(s.links).length,
    collections: Object.keys(s.collections).length,
    assessments: Object.keys(s.assessments).length,
    ...extra,
  }
}

export interface BadgeState extends Badge {
  earned: boolean
  value: number
}
export const badgeStates = (f: Facts): BadgeState[] => BADGES.map((x) => ({ ...x, value: Math.min(f[x.fact], x.target), earned: f[x.fact] >= x.target }))

/** The locked badge the student is closest to, for a "next up" hint. */
export function nextBadge(states: BadgeState[]): BadgeState | null {
  return states.filter((s) => !s.earned).sort((a, c) => c.value / c.target - a.value / a.target)[0] ?? null
}

const SEEN = 'ulh-badges-seen-v1'
export function seenBadges(): Set<string> | null {
  try {
    const raw = localStorage.getItem(SEEN)
    return raw ? new Set(JSON.parse(raw) as string[]) : null
  } catch {
    return new Set()
  }
}
export function markSeen(ids: string[]) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...new Set([...(seenBadges() ?? []), ...ids])]))
  } catch {
    /* storage blocked: the message may show again */
  }
}

export function useBadges() {
  const s = useProgress()
  const dates = useDates()
  const today = dates.today()
  const [from, to] = yearRange(today)
  const { activity } = useActivity(from, to)
  const { bests } = useGames()
  const { days } = useDailyResults()
  return useMemo(() => {
    const best = Math.max(bestStreak(activity, s.goals, today), currentStreak(activity, s.goals, today))
    const gamesTried = new Set(Object.keys(bests).map((g) => (g.startsWith('sudoku') ? 'sudoku' : g))).size
    const dailySolved = Object.values(days).reduce((n, d) => n + Object.values(d).filter((o) => o?.solved).length, 0)
    const states = badgeStates(factsFrom(s, { bestStreak: best, gamesTried, dailySolved }))
    return { states, earned: states.filter((x) => x.earned), next: nextBadge(states) }
  }, [s, activity, bests, days, today])
}
