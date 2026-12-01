import type { UnitQuestion } from '@/data/repository'

export type SourceFilter = 'all' | 'uni' | 'extra'
export type TypeFilter = 'all' | UnitQuestion['type']

export const SOURCE_FILTERS: [SourceFilter, string][] = [
  ['all', 'All questions'],
  ['uni', 'University materials only'],
  ['extra', 'Extra practice only'],
]
export const TYPE_FILTERS: [TypeFilter, string][] = [
  ['all', 'All types'],
  ['mcq', 'Multiple choice'],
  ['tf', 'True / false'],
  ['num', 'Calculations'],
  ['short', 'Short answer'],
]

export function filterQuestions(qs: UnitQuestion[], { weeks, src = 'all', type = 'all' }: { weeks?: number[]; src?: SourceFilter; type?: TypeFilter }) {
  return qs.filter(
    (q) =>
      (!weeks || weeks.includes(q.week)) &&
      (src === 'all' || (src === 'uni' ? q.source !== 'extra' : q.source === 'extra')) &&
      (type === 'all' || q.type === type),
  )
}

export function statsFor(qs: UnitQuestion[], answers: Record<string, { correct: boolean }>) {
  const answered = qs.filter((q) => answers[q.key])
  return { total: qs.length, answered: answered.length, correct: answered.filter((q) => answers[q.key].correct).length }
}
