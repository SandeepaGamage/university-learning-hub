import { Link, useOutletContext, useParams } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useLesson, useWeeks } from '@/data/hooks'
import { ErrorState, LoadingState } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { Blocks } from '@/features/lesson/BlockRenderer'
import { NotFound } from './NotFound'

export function LessonPage() {
  const unit = useOutletContext<Unit>()
  const { lessonKey } = useParams()
  const lesson = useLesson(unit.id, lessonKey)
  const weeks = useWeeks(unit.id)
  if (lesson.isLoading) return <LoadingState label="Loading lesson" />
  if (lesson.isError) return <ErrorState message="This lesson could not be loaded." onRetry={() => lesson.refetch()} />
  if (!lesson.data) return <NotFound />
  const l = lesson.data
  const week = weeks.data?.find((w) => w.id === l.weekId)

  return (
    <article className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
        <Link to={`/units/${unit.slug}`} className="hover:text-accent-700 dark:hover:text-accent-300">
          {unit.code}
        </Link>
        <Icon name="chevron" className="h-3.5 w-3.5" />
        {week && (
          <Link to={`/units/${unit.slug}/weeks/${week.number}`} className="hover:text-accent-700 dark:hover:text-accent-300">
            {unit.periodLabel} {week.number}
          </Link>
        )}
      </nav>
      <header className="mb-6">
        <div className="text-xs font-bold uppercase tracking-wider text-accent-600 dark:text-accent-400">{l.topicTitle}</div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{l.title}</h1>
        <p className="mt-2 text-[15px] leading-7 text-slate-600 dark:text-slate-400">{l.summary}</p>
      </header>
      {l.objectives.length > 0 && (
        <section className="card mb-6 p-5" aria-labelledby="objectives">
          <h2 id="objectives" className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Icon name="target" className="h-4 w-4" /> Learning objectives
          </h2>
          <ul className="mt-2 space-y-1.5">
            {l.objectives.map((o) => (
              <li key={o} className="flex gap-2 text-[15px]">
                <Icon name="check" className="mt-1 h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" /> {o}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="prose-lesson">
        <Blocks blocks={l.blocks} />
      </div>
    </article>
  )
}
