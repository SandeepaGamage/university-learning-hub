import { periodName } from '@/content/period'
import { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useWeekMaterials } from '@/data/hooks'
import { Bar, EmptyState, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { progress, useProgress } from '@/features/progress/store'
import { seeded, shuffled } from '@/features/quiz/grading'
import { useDates } from '@/features/preferences/preferences'
import { addDays } from '@/lib/dates'
import { builtInCards, scheduleOf } from '@/features/review/deck'
import { describeGap, schedule, type Rating } from '@/features/review/scheduler'
import { ReviewCard } from '@/features/review/ReviewCard'

type Filter = 'all' | 'due' | 'new' | 'learnt'

/**
 * Browse and practise one unit's cards (key terms and concept cards). Answers here count towards
 * spaced repetition exactly like Due Today.
 */
export function Flashcards() {
  const unit = useOutletContext<Unit>()
  const materials = useWeekMaterials(unit.id)
  const state = useProgress()
  const dates = useDates()
  const [week, setWeek] = useState<number | 'all'>('all')
  const [filter, setFilter] = useState<Filter>('all')
  const [shuffleSeed, setShuffleSeed] = useState(0)
  const [i, setI] = useState(0)
  const [answered, setAnswered] = useState(0)

  const now = Date.now()
  const endOfToday = dates.dayStart(addDays(dates.today(now), 1))
  const all = useMemo(() => builtInCards(unit.id, materials.data ?? []), [unit.id, materials.data])
  const statusOf = (key: string) => {
    const s = scheduleOf(state, key, now)
    return !s ? 'new' : s.due < endOfToday ? 'due' : 'learnt'
  }
  const deck = useMemo(() => {
    const d = all.filter((c) => (week === 'all' || c.week === week) && (filter === 'all' || statusOf(c.key) === filter))
    return shuffleSeed ? shuffled(d, seeded(shuffleSeed)) : d
    // Answering should not reshuffle or shrink the deck while studying, except via filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, week, filter, shuffleSeed])

  if (materials.isLoading) return <LoadingState label="Loading flashcards" />
  const learnt = all.filter((c) => statusOf(c.key) === 'learnt').length
  const started = all.filter((c) => statusOf(c.key) !== 'new').length
  const card = deck[Math.min(i, deck.length - 1)]
  const sch = card ? scheduleOf(state, card.key, now) : undefined
  const go = (n: number) => setI(Math.max(0, Math.min(deck.length - 1, n)))
  const rate = (r: Rating) => {
    const t = Date.now()
    progress.recordReview(card.key, r, schedule(scheduleOf(progress.get(), card.key, t), r, t, dates.tz), dates.today(t))
    setAnswered((n) => n + 1)
    if (i < deck.length - 1) go(i + 1)
  }
  const reset = (fn: () => void) => {
    fn()
    setI(0)
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow={`${unit.code} · Flashcards`}
        title="Flashcards"
        actions={
          <Link to={`/review?unit=${unit.id}`} className="btn-soft">
            <Icon name="cards" className="h-4 w-4" /> Due today for {unit.code}
          </Link>
        }
      >
        Read the front, try to recall the answer, then show it and say how well you remembered. Cards you find hard come back sooner in your daily review.
      </PageHeader>
      <div className="mb-4 text-sm text-slate-600 dark:text-slate-400">
        {started} of {all.length} cards started · {learnt} not due again until after today
        <Bar value={all.length ? (learnt / all.length) * 100 : 0} className="mt-1" />
      </div>
      <div className="mb-4 flex flex-wrap gap-3">
        <select className="input !w-auto" aria-label={`Filter by ${unit.periodLabel.toLowerCase()}`} value={week} onChange={(e) => reset(() => setWeek(e.target.value === 'all' ? 'all' : Number(e.target.value)))}>
          <option value="all">All {unit.periodLabel.toLowerCase()}s</option>
          {(materials.data ?? []).map((w) => (
            <option key={w.number} value={w.number}>
              {periodName(unit, w)}: {w.shortTitle}
            </option>
          ))}
        </select>
        <select className="input !w-auto" aria-label="Which cards" value={filter} onChange={(e) => reset(() => setFilter(e.target.value as Filter))}>
          <option value="all">All cards</option>
          <option value="due">Due today</option>
          <option value="new">Not started yet</option>
          <option value="learnt">Not due yet</option>
        </select>
        <button type="button" className="btn-ghost" onClick={() => reset(() => setShuffleSeed(Date.now() % 100000))}>
          <Icon name="shuffle" className="h-4 w-4" /> Shuffle
        </button>
      </div>

      {!card ? (
        <EmptyState title="No cards here" icon="cards">
          Try another filter.
        </EmptyState>
      ) : (
        <>
          <ReviewCard
            key={`${card.key}-${answered}`}
            card={card}
            schedule={sch}
            label={card.weekLabel ?? `${unit.periodLabel} ${card.week}`}
            now={now}
            tz={dates.tz}
            onRate={rate}
          />
          <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
            {!sch ? 'Not started yet' : sch.due <= now ? 'Due now' : `Next review in ${describeGap(now, sch.due)}`}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="btn-ghost" disabled={i === 0} onClick={() => go(i - 1)}>
              <Icon name="chevron" className="h-4 w-4 rotate-180" /> Previous
            </button>
            <span className="text-sm text-slate-500">
              {Math.min(i, deck.length - 1) + 1} / {deck.length}
            </span>
            <button type="button" className="btn-ghost" disabled={i >= deck.length - 1} onClick={() => go(i + 1)}>
              Skip <Icon name="chevron" className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </div>
  )
}
