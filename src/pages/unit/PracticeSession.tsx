import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import type { Unit, Week } from '@/content/schema/structure'
import { periodNameOf } from '@/content/period'
import { useQuestions, useQuizzes, useWeeks } from '@/data/hooks'
import type { UnitQuestion } from '@/data/repository'
import { Bar, EmptyState, LoadingState, ProgressRing } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { renderInline } from '@/content/inline'
import { QuestionCard } from '@/features/quiz/QuestionCard'
import { seeded, shuffled } from '@/features/quiz/grading'
import { filterQuestions, type SourceFilter, type TypeFilter } from '@/features/quiz/select'
import { newId, progress, useProgress } from '@/features/progress/store'

/**
 * One practice run. The question list is fixed when the run starts (from the URL), so re-renders,
 * answers being saved, or the mistakes list shrinking never reshuffle it mid-way.
 */
export function PracticeSession() {
  const unit = useOutletContext<Unit>()
  const [params] = useSearchParams()
  const questions = useQuestions(unit.id)
  const quizzes = useQuizzes(unit.id)
  const weeks = useWeeks(unit.id)
  if (questions.isLoading || quizzes.isLoading || weeks.isLoading) return <LoadingState label="Preparing questions" />
  // Remount (fresh run) whenever the URL changes, e.g. "retry incorrect".
  return <Run key={params.toString()} unit={unit} all={questions.data ?? []} quizzes={quizzes.data ?? []} weeks={weeks.data ?? []} params={params} />
}

function pickQuestions(all: UnitQuestion[], params: URLSearchParams, quizWeeks: number[] | undefined, mistakes: Record<string, number>, seed: number) {
  const mode = params.get('mode') ?? 'ordered'
  const keys = params.get('keys')
  if (keys) {
    const set = keys.split(',')
    return all.filter((q) => set.includes(q.key))
  }
  if (mode === 'mistakes') return all.filter((q) => mistakes[q.key])
  const week = params.get('week')
  const pool = filterQuestions(all, {
    weeks: week ? [Number(week)] : quizWeeks,
    src: (params.get('src') as SourceFilter) ?? 'all',
    type: (params.get('type') as TypeFilter) ?? 'all',
  })
  if (mode === 'random') {
    const n = Number(params.get('n')) || pool.length
    return shuffled(pool, seeded(seed)).slice(0, n)
  }
  return pool
}

function Run({ unit, all, quizzes, weeks, params }: { unit: Unit; all: UnitQuestion[]; quizzes: { id: string; title: string; weekNumbers: number[] }[]; weeks: Week[]; params: URLSearchParams }) {
  const navigate = useNavigate()
  const state = useProgress()
  const [seed] = useState(() => Date.now() % 100000)
  const [attemptId] = useState(newId)
  const quiz = quizzes.find((q) => q.id === params.get('quiz'))
  // Fixed for the whole run.
  const [list] = useState(() => pickQuestions(all, params, quiz?.weekNumbers, state.mistakes, seed))
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<Record<string, boolean>>({})
  const [finished, setFinished] = useState(false)
  const top = useRef<HTMLDivElement>(null)
  const nameOf = (n: number) => periodNameOf(unit, weeks, n)
  const mode = params.get('mode')
  // The account only accepts these modes; anything else (e.g. a link from search) is ordinary practice.
  const savedMode = mode && ['ordered', 'random', 'retry', 'mistakes'].includes(mode) ? mode : 'practice'
  const week = params.get('week')
  const title = params.get('keys') ? 'Retry incorrect answers' : mode === 'mistakes' ? 'My mistakes' : week ? `${nameOf(Number(week))} practice` : quiz ? `${quiz.title} ${mode === 'random' ? 'random set' : 'practice'}` : 'Practice'

  // Braces matter: newer Chrome returns a Promise from scrollIntoView, and React would treat it as a cleanup.
  useEffect(() => {
    top.current?.scrollIntoView?.({ block: 'start', behavior: 'auto' })
  }, [index, finished])

  const done = Object.keys(results).length
  const correct = Object.values(results).filter(Boolean).length
  const finish = () => {
    setFinished(true)
    if (done > 0) progress.recordAttempt({ id: attemptId, unitId: unit.id, mode: savedMode, title, score: correct, total: done })
  }

  if (list.length === 0)
    return (
      <EmptyState title="No questions match" icon="quiz">
        <Link to={`/units/${unit.slug}/quiz`} className="text-accent-700 underline dark:text-accent-300">
          Back to quiz practice
        </Link>
      </EmptyState>
    )

  if (finished) return <Results unit={unit} nameOf={nameOf} list={list} results={results} title={title} onRetry={(keys) => navigate(`/units/${unit.slug}/practice?keys=${keys.join(',')}&mode=retry`)} />

  const q = list[index]
  const last = index === list.length - 1
  return (
    <div ref={top} className="mx-auto max-w-3xl scroll-mt-24">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/units/${unit.slug}/quiz`} className="text-sm text-slate-500 hover:text-accent-700 dark:hover:text-accent-300">
            ← Quiz practice
          </Link>
          <h1 className="text-xl font-extrabold">{title}</h1>
        </div>
        <div className="text-right text-sm">
          <div className="font-semibold" aria-live="polite">
            Score: {correct} / {done}
          </div>
          <button type="button" className="text-slate-500 underline hover:text-accent-700" onClick={finish}>
            Finish now
          </button>
        </div>
      </div>
      <Bar value={((index + (results[q.key] !== undefined ? 1 : 0)) / list.length) * 100} className="mb-4" label={`Question ${index + 1} of ${list.length}`} />
      <QuestionCard
        key={q.key}
        q={q}
        period={nameOf(q.week)}
        number={index + 1}
        total={list.length}
        seed={seed + index}
        onAnswer={(ok, response) => {
          setResults((r) => ({ ...r, [q.key]: ok }))
          progress.recordAnswer(q.key, ok, { attemptId, mode: savedMode, title, response })
        }}
        footer={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={() => (last ? finish() : setIndex(index + 1))}>
              {last ? 'See results' : 'Next question'} <Icon name="chevron" className="h-4 w-4" />
            </button>
            {results[q.key] === false && q.reviseLessonKey && (
              // A new tab, so the practice run is not lost.
              <a href={`/units/${unit.slug}/lessons/${q.reviseLessonKey}`} target="_blank" rel="noopener" className="btn-soft">
                <Icon name="book" className="h-4 w-4" /> Reread the lesson
              </a>
            )}
          </div>
        }
      />
    </div>
  )
}

function Results({ unit, nameOf, list, results, title, onRetry }: { unit: Unit; nameOf: (week: number) => string; list: UnitQuestion[]; results: Record<string, boolean>; title: string; onRetry: (keys: string[]) => void }) {
  const answered = list.filter((q) => results[q.key] !== undefined)
  const wrong = answered.filter((q) => !results[q.key])
  const correct = answered.length - wrong.length
  const pct = answered.length ? Math.round((correct / answered.length) * 100) : 0
  const byWeek = useMemo(() => {
    const m = new Map<number, { right: number; total: number }>()
    for (const q of answered) {
      const e = m.get(q.week) ?? { right: 0, total: 0 }
      e.total++
      if (results[q.key]) e.right++
      m.set(q.week, e)
    }
    return [...m.entries()].sort(([a], [b]) => a - b)
  }, [answered, results])
  const message = pct >= 85 ? 'Excellent work. You are ready for this material.' : pct >= 65 ? 'Good progress. Review the questions you missed.' : 'Keep going. Re-read the lessons behind the questions you missed, then retry them.'

  return (
    <div className="mx-auto max-w-3xl">
      <div className="card p-6 text-center">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Results · {title}</div>
        <div className="mt-4 flex justify-center">
          <ProgressRing value={pct} size={120} stroke={10} label={<span className="text-2xl font-extrabold">{pct}%</span>} />
        </div>
        <p className="mt-4 text-lg font-bold">
          {correct} of {answered.length} correct
          {answered.length < list.length && <span className="text-slate-500"> ({list.length - answered.length} skipped)</span>}
        </p>
        <p className="mt-1 text-slate-600 dark:text-slate-400">{message}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {wrong.length > 0 && (
            <button type="button" className="btn-primary" onClick={() => onRetry(wrong.map((q) => q.key))}>
              <Icon name="redo" className="h-4 w-4" /> Retry the {wrong.length} I got wrong
            </button>
          )}
          <Link to={`/units/${unit.slug}/quiz`} className="btn-soft">
            Back to quiz practice
          </Link>
        </div>
      </div>

      {byWeek.length > 1 && (
        <div className="card mt-6 p-5">
          <h2 className="mb-3 font-bold">By {unit.periodLabel.toLowerCase()}</h2>
          <ul className="space-y-2">
            {byWeek.map(([w, s]) => (
              <li key={w} className="grid grid-cols-[6rem_1fr_4rem] items-center gap-3 text-sm">
                <span>{nameOf(w)}</span>
                <Bar value={(s.right / s.total) * 100} />
                <span className="text-right font-semibold">
                  {s.right}/{s.total}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {wrong.length > 0 && (
        <div className="card mt-6 p-5">
          <h2 className="mb-3 font-bold">Questions to review</h2>
          <ol className="space-y-3">
            {wrong.map((q) => (
              <li key={q.key} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
                <div className="mb-1 text-xs font-semibold text-slate-500">{nameOf(q.week)}</div>
                <div className="font-medium">{renderInline(q.prompt)}</div>
                <div className="mt-1 text-slate-600 dark:text-slate-400">{renderInline(q.explanation)}</div>
                {q.reviseLessonKey && (
                  <Link to={`/units/${unit.slug}/lessons/${q.reviseLessonKey}`} className="mt-1 inline-block font-semibold underline underline-offset-2">
                    Reread the lesson
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
