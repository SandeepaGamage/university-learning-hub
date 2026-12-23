import { periodName } from '@/content/period'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useLessons, useQuestions, useWeekMaterials } from '@/data/hooks'
import { renderInline } from '@/content/inline'
import { Bar, EmptyState, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { Blocks } from '@/features/lesson/BlockRenderer'
import { useProgress } from '@/features/progress/store'
import { NotFound } from './NotFound'

const R = renderInline

export function WeekPage() {
  const unit = useOutletContext<Unit>()
  const { number } = useParams()
  const materials = useWeekMaterials(unit.id)
  const lessons = useLessons(unit.id)
  const questions = useQuestions(unit.id)
  const { lessons: lessonProgress } = useProgress()
  if (materials.isLoading || lessons.isLoading) return <LoadingState />
  const week = materials.data?.find((w) => String(w.number) === number)
  if (!week) return <NotFound />
  const items = lessons.data?.filter((l) => l.weekId === `${unit.id}.w${week.number}`) ?? []
  const done = items.filter((l) => lessonProgress[l.key]?.status === 'completed').length
  const qCount = questions.data?.filter((q) => q.week === week.number).length ?? 0
  const p = unit.periodLabel
  const base = `/units/${unit.slug}`

  return (
    <div>
      <PageHeader eyebrow={`${unit.code} · ${periodName(unit, week)}`} title={week.title}>
        {week.description}
      </PageHeader>
      {week.sources && (
        <p className="-mt-3 mb-6 flex items-start gap-2 text-sm text-slate-500">
          <Icon name="book" className="mt-0.5 h-4 w-4 shrink-0" /> Based on: {week.sources}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {week.intro.length > 0 && (
            <section className="prose-lesson mb-6" aria-label="Introduction">
              <Blocks blocks={week.intro} />
            </section>
          )}

          <section aria-labelledby="lessons-heading" className="mb-8">
            <div className="mb-3 flex items-end justify-between gap-3">
              <h2 id="lessons-heading" className="text-lg font-bold">
                Lessons
              </h2>
              <span className="text-sm text-slate-500">
                {done} of {items.length} completed
              </span>
            </div>
            {items.length === 0 && <EmptyState title="Lessons coming soon">The lessons for this {p.toLowerCase()} will appear here once they are published.</EmptyState>}
            <ol className="grid gap-3">
              {items.map((l, i) => {
                const st = lessonProgress[l.key]?.status
                return (
                  <li key={l.id}>
                    <Link to={`${base}/lessons/${l.key}`} className="card group flex items-center gap-4 p-4 transition hover:border-accent-300 dark:hover:border-accent-700">
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 text-sm font-bold ${st === 'completed' ? 'border-emerald-500 bg-emerald-500 text-white' : st ? 'border-accent-400 text-accent-600' : 'border-slate-200 text-slate-500 dark:border-slate-700'}`}
                        aria-label={st === 'completed' ? 'Completed' : st ? 'Started' : 'Not started'}
                      >
                        {st === 'completed' ? <Icon name="check" className="h-4 w-4" /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{R(l.title)}</span>
                        <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-400">{R(l.summary)}</span>
                      </span>
                      <Icon name="chevron" className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-accent-600" />
                    </Link>
                  </li>
                )
              })}
            </ol>
          </section>

          {week.keyTakeaways.length > 0 && (
            <section className="card mb-6 p-5" aria-labelledby="takeaways">
              <h2 id="takeaways" className="mb-2 flex items-center gap-2 font-bold">
                <Icon name="check" className="h-5 w-5 text-emerald-600" /> Key takeaways
              </h2>
              <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-7">
                {week.keyTakeaways.map((t, i) => (
                  <li key={i}>{R(t)}</li>
                ))}
              </ul>
            </section>
          )}

          {week.commonMistakes.length > 0 && (
            <section className="card mb-6 p-5" aria-labelledby="mistakes">
              <h2 id="mistakes" className="mb-3 flex items-center gap-2 font-bold">
                <Icon name="alert" className="h-5 w-5 text-rose-600" /> Common mistakes
              </h2>
              <ul className="space-y-3">
                {week.commonMistakes.map((m, i) => (
                  <li key={i} className="grid gap-2 text-[15px] leading-7 sm:grid-cols-2">
                    <div className="rounded-lg bg-rose-50 px-3 py-2 dark:bg-rose-950/30">
                      <span className="text-xs font-bold uppercase text-rose-700 dark:text-rose-300">Mistake</span>
                      <div>{R(m.wrong)}</div>
                    </div>
                    <div className="rounded-lg bg-emerald-50 px-3 py-2 dark:bg-emerald-950/30">
                      <span className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">Instead</span>
                      <div>{R(m.right)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          {week.objectives.length > 0 && (
            <section className="card p-5" aria-labelledby="objectives">
              <h2 id="objectives" className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Icon name="target" className="h-4 w-4" /> Learning objectives
              </h2>
              <ul className="mt-2 space-y-1.5 text-[15px]">
                {week.objectives.map((o, i) => (
                  <li key={i} className="flex gap-2">
                    <Icon name="check" className="mt-1 h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" /> <span>{R(o)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Your progress</h2>
            <Bar value={items.length ? (done / items.length) * 100 : 0} className="mt-2" />
            <div className="mt-4 grid gap-2">
              <Link to={`${base}/practice?week=${week.number}&mode=ordered`} className={`btn-primary ${qCount ? '' : 'pointer-events-none opacity-50'}`}>
                <Icon name="quiz" className="h-4 w-4" /> Practise {week.label ?? `this ${p.toLowerCase()}`} ({qCount})
              </Link>
              <Link to={`${base}/flashcards`} className="btn-soft">
                <Icon name="cards" className="h-4 w-4" /> Flashcards ({week.glossary.length + week.flashcards.length})
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
