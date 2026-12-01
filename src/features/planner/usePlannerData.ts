import { useQueries } from '@tanstack/react-query'
import { contentRepo, useUnits } from '@/data/hooks'
import type { Quiz, Unit, Week } from '@/content/schema/structure'
import { useProgress } from '@/features/progress/store'
import { inlineToText } from '@/content/inlineParse'
import type { PlanLesson } from './planner'

export interface UnitPlanData {
  unit: Unit
  weeks: Week[]
  quizzes: Quiz[]
  lessons: PlanLesson[]
  /** Question keys per week number. */
  questions: Map<number, string[]>
  /** Every question's key, week and kind of question. */
  questionMeta: { key: string; week: number; kind: string; prompt: string }[]
}

/** Every unit's weeks, lessons (with whether they are read), quizzes and question keys, for planning. */
export function usePlannerData(): { units: UnitPlanData[]; loading: boolean; error: boolean } {
  const units = useUnits()
  const state = useProgress()
  const list = units.data ?? []
  const q = (name: string, fn: (id: string) => Promise<unknown>) => list.map((u) => ({ queryKey: [name, u.id], queryFn: () => fn(u.id) }))
  const weeks = useQueries({ queries: q('weeks', (id) => contentRepo.listWeeks(id)) })
  const lessons = useQueries({ queries: q('lessons', (id) => contentRepo.listLessons(id)) })
  const quizzes = useQueries({ queries: q('quizzes', (id) => contentRepo.listQuizzes(id)) })
  const questions = useQueries({ queries: q('questions', (id) => contentRepo.listQuestions(id)) })
  const all = [...weeks, ...lessons, ...quizzes, ...questions]
  const loading = units.isLoading || all.some((x) => x.isLoading)
  const error = units.isError || all.some((x) => x.isError)

  const data = list.map((unit, i): UnitPlanData => {
    const ws = (weeks[i]?.data ?? []) as Week[]
    const numberOf = new Map(ws.map((w) => [w.id, w.number]))
    const ls = (lessons[i]?.data ?? []) as Awaited<ReturnType<typeof contentRepo.listLessons>>
    const qs = (questions[i]?.data ?? []) as Awaited<ReturnType<typeof contentRepo.listQuestions>>
    const byWeek = new Map<number, string[]>()
    for (const x of qs) byWeek.set(x.week, [...(byWeek.get(x.week) ?? []), x.key])
    return {
      unit,
      weeks: ws,
      quizzes: (quizzes[i]?.data ?? []) as Quiz[],
      lessons: ls.map((l) => ({ key: l.key, unit: unit.id, week: numberOf.get(l.weekId) ?? 0, title: inlineToText(l.title), order: l.displayOrder, done: state.lessons[l.key]?.status === 'completed' })),
      questions: byWeek,
      questionMeta: qs.map((x) => ({ key: x.key, week: x.week, kind: x.kind, prompt: inlineToText(x.prompt) })),
    }
  })
  return { units: data, loading, error }
}
