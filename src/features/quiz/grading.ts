import type { Question } from '@/content/schema/questions'

/** Reads a typed number, accepting $, commas, %, spaces and unicode minus signs. */
export function parseNum(raw: unknown): number {
  if (raw == null) return NaN
  const s = String(raw).replace(/[$,%\s]/g, '').replace(/[−–]/g, '-')
  if (!s) return NaN
  return Number(s)
}

/** What a student submitted, by question type. Indexes always refer to the question's stored option order. */
export type Response = { type: 'choice'; index: number } | { type: 'choices'; indexes: number[] } | { type: 'bool'; value: boolean } | { type: 'text'; value: string } | { type: 'pairs'; rights: number[] }

/** Marks a response. Short answers are self-marked, so they return null here. */
export function isCorrect(q: Question, r: Response): boolean | null {
  switch (q.type) {
    case 'mcq':
      return r.type === 'choice' && r.index === q.answer
    case 'multi': {
      if (r.type !== 'choices') return false
      const a = [...q.answers].sort().join(',')
      return [...new Set(r.indexes)].sort().join(',') === a
    }
    case 'tf':
      return r.type === 'bool' && r.value === q.answer
    case 'num': {
      if (r.type !== 'text') return false
      const v = parseNum(r.value)
      if (Number.isNaN(v)) return false
      const tol = (q.tolerance ?? 0) + 1e-9
      if (Math.abs(v - q.answer) <= tol) return true
      return !!q.absOk && Math.abs(Math.abs(v) - Math.abs(q.answer)) <= tol
    }
    case 'match':
      return r.type === 'pairs' && r.rights.length === q.pairs.length && r.rights.every((right, left) => right === left)
    case 'short':
      return null
  }
}

/** A stable pseudo-random generator so a quiz attempt keeps its order when re-rendered. */
export function seeded(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

export function shuffled<T>(items: T[], rand: () => number): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Display order of a question's options for one attempt. Options marked fixedOrder keep their written order. */
export function optionOrder(q: Question, rand: () => number): number[] {
  if (q.type !== 'mcq' && q.type !== 'multi') return []
  const idx = q.options.map((_, i) => i)
  return q.fixedOrder ? idx : shuffled(idx, rand)
}
