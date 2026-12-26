import { periodName } from '@/content/period'
import { useEffect, useMemo, useRef } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useLesson, useLessons, useWeekMaterials, useWeeks } from '@/data/hooks'
import { renderInline } from '@/content/inline'
import { ErrorState, LoadingState } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { Blocks } from '@/features/lesson/BlockRenderer'
import { TermsContext } from '@/features/glossary/context'
import { markTerms } from '@/features/glossary/terms'
import { LessonAnnotations } from '@/features/notes/LessonAnnotations'
import { progress, useProgress } from '@/features/progress/store'
import { LessonCheck } from '@/features/quiz/LessonCheck'
import { focusReadingMode, useFocusReading } from '@/features/preferences/reading'
import { NotFound } from './NotFound'

const R = renderInline

export function LessonPage() {
  const unit = useOutletContext<Unit>()
  const { lessonKey } = useParams()
  const lesson = useLesson(unit.id, lessonKey)
  const lessons = useLessons(unit.id)
  const weeks = useWeeks(unit.id)
  const materials = useWeekMaterials(unit.id)
  const state = useProgress()
  const terms = useMemo(() => {
    const week = weeks.data?.find((w) => w.id === lesson.data?.weekId)?.number
    if (!lesson.data || !week) return new Map()
    const glossary = (materials.data ?? []).flatMap((m) => m.glossary.map((g) => ({ ...g, week: m.number })))
    return markTerms(lesson.data.blocks, glossary, week)
  }, [lesson.data, weeks.data, materials.data])
  const found = !!lesson.data
  const body = useRef<HTMLDivElement>(null)
  const reading = useFocusReading()

  // Focus reading ends with Esc, and when leaving the lesson page.
  useEffect(() => {
    if (!reading) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && focusReadingMode.set(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [reading])
  useEffect(() => () => focusReadingMode.set(false), [])

  useEffect(() => {
    if (found && lessonKey) progress.openLesson(lessonKey)
    if (found) window.scrollTo({ top: 0 })
  }, [found, lessonKey])

  if (lesson.isLoading) return <LoadingState label="Loading lesson" />
  if (lesson.isError) return <ErrorState message="This lesson could not be loaded." onRetry={() => lesson.refetch()} />
  if (!lesson.data) return <NotFound />
  const l = lesson.data
  const week = weeks.data?.find((w) => w.id === l.weekId)
  const all = lessons.data ?? []
  const idx = all.findIndex((x) => x.key === l.key)
  const prev = idx > 0 ? all[idx - 1] : undefined
  const next = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : undefined
  const completed = state.lessons[l.key]?.status === 'completed'
  const bookmarked = !!state.bookmarks[l.key]
  const base = `/units/${unit.slug}`

  return (
    <article data-reading style={{ maxWidth: 'var(--read-width, 48rem)' }}>
      {reading && (
        <button type="button" className="btn-primary fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 shadow-lg" onClick={() => focusReadingMode.set(false)}>
          <Icon name="x" className="h-4 w-4" /> Exit focus reading
        </button>
      )}
      <nav data-chrome aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
        <Link to={base} className="hover:text-accent-700 dark:hover:text-accent-300">
          {unit.code}
        </Link>
        <Icon name="chevron" className="h-3.5 w-3.5" />
        {week && (
          <Link to={`${base}/weeks/${week.number}`} className="hover:text-accent-700 dark:hover:text-accent-300">
            {periodName(unit, week)}: {week.shortTitle}
          </Link>
        )}
      </nav>
      <header className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-accent-600 dark:text-accent-400">{R(l.topicTitle)}</div>
          <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => focusReadingMode.set(!reading)}
            aria-pressed={reading}
            title="Hide everything except the lesson (Esc to leave)"
            className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Icon name="book" className="h-4 w-4" /> Focus reading
          </button>
          <button
            type="button"
            onClick={() => progress.toggleBookmark(l.key)}
            aria-pressed={bookmarked}
            className={`flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium transition hover:bg-slate-100 dark:hover:bg-slate-800 ${bookmarked ? 'text-amber-600' : 'text-slate-500'}`}
          >
            <Icon name="bookmark" className="h-4 w-4" /> {bookmarked ? 'Bookmarked' : 'Bookmark'}
          </button>
          </div>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{R(l.title)}</h1>
        <p className="mt-2 text-[0.94rem] leading-relaxed text-slate-600 dark:text-slate-400">{R(l.summary)}</p>
      </header>
      {l.objectives.length > 0 && (
        <section className="card mb-6 p-5" aria-labelledby="objectives">
          <h2 id="objectives" className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Icon name="target" className="h-4 w-4" /> Learning objectives
          </h2>
          <ul className="mt-2 space-y-1.5">
            {l.objectives.map((o) => (
              <li key={o} className="flex gap-2 text-[15px]">
                <Icon name="check" className="mt-1 h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" /> <span>{R(o)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="prose-lesson" ref={body}>
        <TermsContext.Provider value={terms}>
          <Blocks blocks={l.blocks} marked />
        </TermsContext.Provider>
      </div>
      <LessonAnnotations lesson={l} unit={unit} rootRef={body} />
      <LessonCheck key={l.key} unit={unit} lesson={l} bodyRef={body} period={week && periodName(unit, week)} />

      <section className="card mt-4 p-5" aria-label="Finish this lesson">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold">{completed ? 'Lesson completed' : 'Finished reading?'}</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">
              {completed ? 'Nice work. It counts towards your progress.' : 'Mark it complete to track your progress.'}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {week && (
              <Link to={`${base}/practice?week=${week.number}&mode=ordered`} className="btn-soft">
                <Icon name="quiz" className="h-4 w-4" /> Practise {week.label ?? `${unit.periodLabel.toLowerCase()} ${week.number}`}
              </Link>
            )}
            <button type="button" className={completed ? 'btn-soft' : 'btn-primary'} onClick={() => progress.setLessonComplete(l.key, !completed)} aria-pressed={completed}>
              <Icon name="check" className="h-4 w-4" /> {completed ? 'Completed' : 'Mark as complete'}
            </button>
          </div>
        </div>
      </section>

      <nav aria-label="Lesson navigation" className="mt-4 grid gap-3 sm:grid-cols-2">
        {prev ? (
          <Link to={`${base}/lessons/${prev.key}`} className="card p-4 transition hover:border-accent-300 dark:hover:border-accent-700">
            <div className="text-xs font-semibold text-slate-500">← Previous</div>
            <div className="font-semibold">{R(prev.title)}</div>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            to={`${base}/lessons/${next.key}`}
            onClick={() => !completed && progress.setLessonComplete(l.key, true)}
            className="card p-4 text-right transition hover:border-accent-300 dark:hover:border-accent-700"
          >
            <div className="text-xs font-semibold text-slate-500">{completed ? 'Next →' : 'Complete and continue →'}</div>
            <div className="font-semibold">{R(next.title)}</div>
          </Link>
        )}
      </nav>
    </article>
  )
}
