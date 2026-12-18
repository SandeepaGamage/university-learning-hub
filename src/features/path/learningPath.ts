import type { Quiz, Week } from '@/content/schema/structure'

export type PathStep = { kind: 'week'; week: Week } | { kind: 'quiz'; quiz: Quiz; label: string }

/**
 * A unit as one path: its weeks (or topics) in order, with each quiz placed as a checkpoint right
 * after the last week it covers. A quiz that covers weeks beyond the last one goes at the end.
 */
export function buildPath(weeks: Week[], quizzes: Quiz[]): PathStep[] {
  const sorted = [...weeks].sort((a, b) => a.number - b.number)
  const lastWeek = sorted.length ? sorted[sorted.length - 1].number : 0
  const placed = quizzes.map((quiz, i) => ({ quiz, label: `Q${i + 1}`, after: Math.min(Math.max(...quiz.weekNumbers), lastWeek) }))
  const steps: PathStep[] = []
  for (const week of sorted) {
    steps.push({ kind: 'week', week })
    for (const q of placed) if (q.after === week.number) steps.push({ kind: 'quiz', quiz: q.quiz, label: q.label })
  }
  for (const q of placed) if (!sorted.some((w) => w.number === q.after)) steps.push({ kind: 'quiz', quiz: q.quiz, label: q.label })
  return steps
}

/** Sideways offsets that make the list read as a winding path: 0, 1, 2, 1, 0, 1, 2… */
export const pathOffset = (i: number) => [0, 1, 2, 1][i % 4]
