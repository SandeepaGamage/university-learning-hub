import { Link, useOutletContext } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useLessons, useQuestions, useQuizzes, useWeeks } from '@/data/hooks'
import { renderInline } from '@/content/inline'
import { Bar, LoadingState, PageHeader, ProgressRing } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { useProgress } from '@/features/progress/store'
import { filterQuestions, statsFor } from '@/features/quiz/select'

export function UnitHome() {
  const unit = useOutletContext<Unit>()
  const weeks = useWeeks(unit.id)
  const quizzes = useQuizzes(unit.id)
  const lessons = useLessons(unit.id)
  const questions = useQuestions(unit.id)
  const state = useProgress()
  const base = `/units/${unit.slug}`
  const all = lessons.data ?? []
  const done = all.filter((l) => state.lessons[l.key]?.status === 'completed').length
  const pct = all.length ? Math.round((done / all.length) * 100) : 0
  const recent = all.filter((l) => state.lessons[l.key]).sort((a, b) => state.lessons[b.key].lastOpened - state.lessons[a.key].lastOpened)[0]
  const nextUp = recent && state.lessons[recent.key].status !== 'completed' ? recent : all.find((l) => state.lessons[l.key]?.status !== 'completed')

  return (
    <div>
      <PageHeader eyebrow={`${unit.code}${unit.provider ? ` · ${unit.provider}` : ''}`} title={unit.name}>
        {unit.description}
      </PageHeader>

      <section className="card mb-8 flex flex-wrap items-center gap-5 p-5" aria-label="Your progress">
        <ProgressRing value={pct} size={72} stroke={8} label={<span className="text-sm font-extrabold">{pct}%</span>} />
        <div className="min-w-0 flex-1">
          <div className="font-bold">
            {done} of {all.length} lessons completed
          </div>
          {nextUp ? (
            <div className="text-sm text-slate-600 dark:text-slate-400">
              {recent === nextUp ? 'Pick up where you left off: ' : 'Up next: '}
              {renderInline(nextUp.title)}
            </div>
          ) : (
            all.length > 0 && <div className="text-sm text-slate-600 dark:text-slate-400">Every lesson is done. Keep revising with quizzes and flashcards.</div>
          )}
        </div>
        {nextUp && (
          <Link to={`${base}/lessons/${nextUp.key}`} className="btn-primary">
            <Icon name="play" className="h-4 w-4" /> {recent === nextUp ? 'Continue' : done ? 'Next lesson' : 'Start learning'}
          </Link>
        )}
      </section>

      <section aria-labelledby="quiz-heading" className="mb-8">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 id="quiz-heading" className="text-lg font-bold">
            Assessments
          </h2>
          <Link to={`${base}/quiz`} className="text-sm font-semibold text-accent-700 hover:underline dark:text-accent-300">
            All practice options →
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {quizzes.data?.map((q) => {
            const s = statsFor(filterQuestions(questions.data ?? [], { weeks: q.weekNumbers }), state.answers)
            const ready = s.total ? Math.round((s.correct / s.total) * 100) : 0
            return (
              <div key={q.id} className="card flex flex-col gap-3 p-4">
                <div className="flex items-center gap-4">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-600 dark:bg-accent-900/40 dark:text-accent-300">
                    <Icon name="quiz" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold">{q.title}</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Covers {q.description}</div>
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs text-slate-500">
                    <span>Readiness: questions answered correctly</span>
                    <span className="font-semibold">
                      {s.correct} / {s.total}
                    </span>
                  </div>
                  <Bar value={ready} label={`${q.title} readiness ${ready}%`} />
                </div>
                <Link to={`${base}/practice?quiz=${q.id}&mode=random&n=10`} className={`btn-soft self-start ${s.total ? '' : 'pointer-events-none opacity-50'}`}>
                  <Icon name="shuffle" className="h-4 w-4" /> Random 10 questions
                </Link>
              </div>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="weeks-heading">
        <h2 id="weeks-heading" className="mb-3 text-lg font-bold">
          {unit.periodLabel}s
        </h2>
        {weeks.isLoading && <LoadingState />}
        <ol className="grid gap-3">
          {weeks.data?.map((w) => {
            const items = all.filter((l) => l.weekId === w.id)
            const wDone = items.filter((l) => state.lessons[l.key]?.status === 'completed').length
            return (
              <li key={w.id}>
                <Link to={`${base}/weeks/${w.number}`} className="card group flex items-center gap-4 p-4 transition hover:border-accent-300 dark:hover:border-accent-700">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-600 text-lg font-extrabold text-white">{w.number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{w.title}</span>
                    <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">{w.description}</span>
                    {items.length > 0 && (
                      <span className="mt-2 flex items-center gap-3 text-xs text-slate-500">
                        <Bar value={(wDone / items.length) * 100} className="max-w-[12rem] flex-1" />
                        {wDone}/{items.length} lessons
                      </span>
                    )}
                  </span>
                  <Icon name="chevron" className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-accent-600" />
                </Link>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
