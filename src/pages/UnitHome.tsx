import { Link, useOutletContext } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useQuizzes, useWeeks } from '@/data/hooks'
import { Badge, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'

export function UnitHome() {
  const unit = useOutletContext<Unit>()
  const weeks = useWeeks(unit.id)
  const quizzes = useQuizzes(unit.id)
  return (
    <div>
      <PageHeader eyebrow={`${unit.code}${unit.provider ? ` · ${unit.provider}` : ''}`} title={unit.name}>
        {unit.description}
      </PageHeader>

      <section aria-labelledby="quiz-heading" className="mb-8">
        <h2 id="quiz-heading" className="mb-3 text-lg font-bold">
          Assessments
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {quizzes.data?.map((q) => (
            <div key={q.id} className="card flex items-center gap-4 p-4">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent-50 text-accent-600 dark:bg-accent-900/40 dark:text-accent-300">
                <Icon name="quiz" />
              </div>
              <div>
                <div className="font-bold">{q.title}</div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Covers {q.description}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="weeks-heading">
        <h2 id="weeks-heading" className="mb-3 text-lg font-bold">
          {unit.periodLabel}s
        </h2>
        {weeks.isLoading && <LoadingState />}
        <ol className="grid gap-3">
          {weeks.data?.map((w) => (
            <li key={w.id}>
              <Link to={`/units/${unit.slug}/weeks/${w.number}`} className="card group flex items-center gap-4 p-4 transition hover:border-accent-300 dark:hover:border-accent-700">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-600 text-lg font-extrabold text-white">{w.number}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{w.title}</span>
                  <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">{w.description}</span>
                </span>
                <Badge className="hidden sm:inline-flex">
                  {unit.periodLabel} {w.number}
                </Badge>
                <Icon name="chevron" className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-accent-600" />
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
