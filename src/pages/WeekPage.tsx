import { Link, useOutletContext, useParams } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useLessons, useWeeks } from '@/data/hooks'
import { EmptyState, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { NotFound } from './NotFound'

export function WeekPage() {
  const unit = useOutletContext<Unit>()
  const { number } = useParams()
  const weeks = useWeeks(unit.id)
  const lessons = useLessons(unit.id)
  if (weeks.isLoading || lessons.isLoading) return <LoadingState />
  const week = weeks.data?.find((w) => String(w.number) === number)
  if (!week) return <NotFound />
  const items = lessons.data?.filter((l) => l.weekId === week.id) ?? []
  const topics = [...new Set(items.map((l) => l.topicTitle))]

  return (
    <div>
      <PageHeader eyebrow={`${unit.code} · ${unit.periodLabel} ${week.number}`} title={week.title}>
        {week.description}
      </PageHeader>
      {items.length === 0 && (
        <EmptyState title="Lessons coming soon">
          The lessons for this {unit.periodLabel.toLowerCase()} will appear here after the content migration.
        </EmptyState>
      )}
      {topics.map((topic) => (
        <section key={topic} className="mb-6">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{topic}</h2>
          <ol className="grid gap-3">
            {items
              .filter((l) => l.topicTitle === topic)
              .map((l, i) => (
                <li key={l.id}>
                  <Link to={`/units/${unit.slug}/lessons/${l.key}`} className="card group flex items-center gap-4 p-4 transition hover:border-accent-300 dark:hover:border-accent-700">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-slate-200 text-sm font-bold text-slate-500 dark:border-slate-700">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{l.title}</span>
                      <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">{l.summary}</span>
                    </span>
                    <Icon name="chevron" className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-accent-600" />
                  </Link>
                </li>
              ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
