import { Link, useOutletContext } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useLessons, useQuestions, useQuizzes, useWeeks } from '@/data/hooks'
import { renderInline } from '@/content/inline'
import { Bar, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { useProgress } from '@/features/progress/store'
import { filterQuestions, statsFor } from '@/features/quiz/select'
import { buildPath, pathOffset } from '@/features/path/learningPath'
import { useDates } from '@/features/preferences/preferences'
import { useActivity } from '@/features/insights/useInsights'
import { currentStreak, goalFor, goalProgress, GOAL_LABEL, yearRange } from '@/features/insights/activity'

/** Sideways step of the winding path, smaller on phones. */
const OFFSET = ['', 'ml-8 sm:ml-16', 'ml-16 sm:ml-32']

export function UnitHome() {
  const unit = useOutletContext<Unit>()
  const weeks = useWeeks(unit.id)
  const quizzes = useQuizzes(unit.id)
  const lessons = useLessons(unit.id)
  const questions = useQuestions(unit.id)
  const state = useProgress()
  const base = `/units/${unit.slug}`
  const all = lessons.data ?? []
  const isDone = (l: { key: string }) => state.lessons[l.key]?.status === 'completed'
  const done = all.filter(isDone).length
  const pct = all.length ? Math.round((done / all.length) * 100) : 0
  const recent = all.filter((l) => state.lessons[l.key]).sort((a, b) => state.lessons[b.key].lastOpened - state.lessons[a.key].lastOpened)[0]
  const nextUp = recent && !isDone(recent) ? recent : all.find((l) => !isDone(l))
  const steps = buildPath(weeks.data ?? [], quizzes.data ?? [])

  return (
    <div>
      <PageHeader eyebrow={`${unit.code}${unit.provider ? ` · ${unit.provider}` : ''}`} title={unit.name}>
        {unit.description}
      </PageHeader>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-labelledby="path-heading" className="min-w-0">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <h2 id="path-heading" className="text-lg font-bold">
              Your path
            </h2>
            <span className="text-sm text-slate-600 dark:text-slate-400">
              {done} of {all.length} lessons · {pct}%
            </span>
          </div>
          {weeks.isLoading && <LoadingState />}
          <ol className="flex flex-col gap-3">
            {steps.map((step, i) => {
              const offset = OFFSET[pathOffset(i)]
              if (step.kind === 'quiz') {
                const q = step.quiz
                const s = statsFor(filterQuestions(questions.data ?? [], { weeks: q.weekNumbers }), state.answers)
                const ready = s.total ? Math.round((s.correct / s.total) * 100) : 0
                return (
                  <li key={q.id} className={offset}>
                    <Link
                      to={`${base}/practice?quiz=${q.id}&mode=random&n=10`}
                      className={`group flex max-w-md items-center gap-4 rounded-2xl p-2 transition hover:bg-slate-100 dark:hover:bg-slate-900 ${s.total ? '' : 'pointer-events-none opacity-60'}`}
                    >
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-2 border-black text-sm font-bold shadow-[0_4px_0_0_#000] dark:border-white dark:shadow-[0_4px_0_0_#fff]">{step.label}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{q.title} checkpoint</span>
                        <span className="block text-sm text-slate-600 dark:text-slate-400">Covers {q.description}</span>
                        <span className="mt-1.5 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                          <Bar value={ready} className="max-w-[8rem] flex-1" label={`${q.title} readiness ${ready}%`} />
                          {s.correct}/{s.total} right · practise 10
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              }
              const w = step.week
              const items = all.filter((l) => l.weekId === w.id)
              const wDone = items.filter(isDone).length
              const complete = items.length > 0 && wDone === items.length
              const current = !!nextUp && nextUp.weekId === w.id
              const node = complete
                ? 'h-14 w-14 bg-black text-white shadow-[0_4px_0_0_#525252] dark:bg-white dark:text-black dark:shadow-[0_4px_0_0_#a3a3a3]'
                : current
                  ? 'h-16 w-16 bg-black text-xl text-white ring-4 ring-slate-300 ring-offset-2 ring-offset-white shadow-[0_5px_0_0_#525252] dark:bg-white dark:text-black dark:ring-slate-600 dark:ring-offset-black'
                  : 'h-14 w-14 border-2 border-slate-300 text-slate-600 shadow-[0_4px_0_0_#d4d4d4] dark:border-slate-700 dark:text-slate-300 dark:shadow-[0_4px_0_0_#404040]'
              return (
                <li key={w.id} className={offset}>
                  <Link to={`${base}/weeks/${w.number}`} className="group flex max-w-md items-center gap-4 rounded-2xl p-2 transition hover:bg-slate-100 dark:hover:bg-slate-900">
                    <span className={`grid shrink-0 place-items-center rounded-full text-lg font-bold ${node}`}>
                      {complete ? <Icon name="check" className="h-6 w-6" /> : w.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {unit.periodLabel} {w.number}
                        {current ? ' · You are here' : complete ? ' · Done' : ''}
                      </span>
                      <span className={`block ${current ? 'font-bold' : 'font-semibold'}`}>{w.title}</span>
                      {items.length > 0 && (
                        <span className="block text-sm text-slate-600 dark:text-slate-400">
                          {wDone} of {items.length} lessons
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>

        <aside className="flex flex-col gap-4 xl:sticky xl:top-20 xl:self-start" aria-label="Today">
          <TodayCard />
          {nextUp ? (
            <section className="card p-5" aria-labelledby="next-heading">
              <h2 id="next-heading" className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {recent === nextUp ? 'Pick up where you left off' : 'Up next'}
              </h2>
              <p className="mt-1 font-semibold">{renderInline(nextUp.title)}</p>
              <Link to={`${base}/lessons/${nextUp.key}`} className="btn-primary mt-4 w-full py-3 text-base">
                <Icon name="play" className="h-4 w-4" /> {recent === nextUp ? 'Continue' : done ? 'Next lesson' : 'Start learning'}
              </Link>
            </section>
          ) : (
            all.length > 0 && <p className="card p-5 text-sm">Every lesson is done. Keep revising with the quiz checkpoints and flashcards.</p>
          )}
          <Link to={`${base}/quiz`} className="btn-soft">
            <Icon name="quiz" className="h-4 w-4" /> All practice options
          </Link>
        </aside>
      </div>
    </div>
  )
}

/** Streak and today's goal, from the same rules as the My progress page. */
function TodayCard() {
  const state = useProgress()
  const dates = useDates()
  const today = dates.today()
  const [from, to] = yearRange(today)
  const { activity } = useActivity(from, to)
  const goal = goalFor(today, state.goals)
  const [goalDone, need] = goalProgress(activity[today], goal)
  const streak = currentStreak(activity, state.goals, today)
  return (
    <section className="card grid grid-cols-2 gap-4 p-5" aria-label="Streak and daily goal">
      <div>
        <div className="flex items-center gap-1.5 text-3xl font-bold tabular-nums">
          <Icon name="flame" className="h-6 w-6" />
          {streak}
        </div>
        <div className="text-sm text-slate-600 dark:text-slate-400">day streak</div>
      </div>
      <div>
        <div className="text-3xl font-bold tabular-nums">
          {Math.min(goalDone, need)}/{need}
        </div>
        <div className="text-sm text-slate-600 dark:text-slate-400">today’s goal</div>
      </div>
      <div className="col-span-2">
        <Bar value={need ? (goalDone / need) * 100 : 0} label="Today’s goal" />
        <Link to="/progress" className="mt-2 inline-block text-xs text-slate-600 underline-offset-2 hover:underline dark:text-slate-400">
          {GOAL_LABEL[goal.kind]} · change goal
        </Link>
      </div>
    </section>
  )
}
