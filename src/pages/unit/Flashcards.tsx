import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { Unit } from '@/content/schema/structure'
import { useWeekMaterials } from '@/data/hooks'
import { renderInline } from '@/content/inline'
import { Bar, EmptyState, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { progress, useProgress } from '@/features/progress/store'
import { seeded, shuffled } from '@/features/quiz/grading'

type Card = { key: string; front: string; back: string; week: number; kind: 'Definition' | 'Concept' }
type Filter = 'all' | 'learning' | 'new'

/** Flip cards for every key term (definition cards) and concept card. Progress is saved per card. */
export function Flashcards() {
  const unit = useOutletContext<Unit>()
  const materials = useWeekMaterials(unit.id)
  const { cards: status } = useProgress()
  const [week, setWeek] = useState<number | 'all'>('all')
  const [filter, setFilter] = useState<Filter>('all')
  const [shuffleSeed, setShuffleSeed] = useState(0)
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)

  const all = useMemo<Card[]>(
    () =>
      (materials.data ?? []).flatMap((w) => [
        ...w.glossary.map((g) => ({ key: g.key, front: g.term, back: g.definition, week: w.number, kind: 'Definition' as const })),
        ...w.flashcards.map((c) => ({ key: c.key, front: c.front, back: c.back, week: w.number, kind: 'Concept' as const })),
      ]),
    [materials.data],
  )
  const deck = useMemo(() => {
    const d = all.filter((c) => (week === 'all' || c.week === week) && (filter === 'all' || (filter === 'learning' ? status[c.key] === 'learning' : !status[c.key])))
    return shuffleSeed ? shuffled(d, seeded(shuffleSeed)) : d
    // Status changes should not reshuffle or shrink the deck while studying, except via filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, week, filter, shuffleSeed])

  if (materials.isLoading) return <LoadingState label="Loading flashcards" />
  const known = all.filter((c) => status[c.key] === 'known').length
  const card = deck[Math.min(i, deck.length - 1)]
  const go = (n: number) => {
    setFlipped(false)
    setI(Math.max(0, Math.min(deck.length - 1, n)))
  }
  const mark = (s: 'known' | 'learning') => {
    progress.setCard(card.key, s)
    if (i < deck.length - 1) go(i + 1)
  }
  const reset = (fn: () => void) => {
    fn()
    setI(0)
    setFlipped(false)
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow={`${unit.code} · Flashcards`} title="Flashcards">
        Read the front, try to recall the answer, then flip. Mark each card so you can focus on the ones you are still learning.
      </PageHeader>
      <div className="mb-4 text-sm text-slate-600 dark:text-slate-400">
        {known} of {all.length} cards known
        <Bar value={all.length ? (known / all.length) * 100 : 0} className="mt-1" />
      </div>
      <div className="mb-4 flex flex-wrap gap-3">
        <select className="input !w-auto" aria-label={`Filter by ${unit.periodLabel.toLowerCase()}`} value={week} onChange={(e) => reset(() => setWeek(e.target.value === 'all' ? 'all' : Number(e.target.value)))}>
          <option value="all">All {unit.periodLabel.toLowerCase()}s</option>
          {(materials.data ?? []).map((w) => (
            <option key={w.number} value={w.number}>
              {unit.periodLabel} {w.number}: {w.shortTitle}
            </option>
          ))}
        </select>
        <select className="input !w-auto" aria-label="Which cards" value={filter} onChange={(e) => reset(() => setFilter(e.target.value as Filter))}>
          <option value="all">All cards</option>
          <option value="learning">Still learning</option>
          <option value="new">Not yet marked</option>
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
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? 'Show the front of the card' : 'Flip to see the answer'}
            className="card flex min-h-[240px] w-full flex-col items-center justify-center p-6 text-center transition hover:border-accent-300 dark:hover:border-accent-700"
          >
            <span className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              {unit.periodLabel} {card.week} · {card.kind} · {flipped ? 'Answer' : 'Question'}
            </span>
            <span key={`${card.key}-${flipped}`} className={`animate-fadeUp ${flipped ? 'text-[16px] leading-7' : 'text-xl font-bold'}`}>
              {renderInline(flipped ? card.back : card.front)}
            </span>
            {!flipped && <span className="mt-4 text-xs text-slate-400">Tap to flip</span>}
            {status[card.key] && (
              <span className={`mt-4 text-xs font-semibold ${status[card.key] === 'known' ? 'text-emerald-600' : 'text-amber-600'}`}>{status[card.key] === 'known' ? 'Marked as known' : 'Still learning'}</span>
            )}
          </button>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="btn-ghost" disabled={i === 0} onClick={() => go(i - 1)}>
              <Icon name="chevron" className="h-4 w-4 rotate-180" /> Previous
            </button>
            <span className="text-sm text-slate-500">
              {Math.min(i, deck.length - 1) + 1} / {deck.length}
            </span>
            <button type="button" className="btn-ghost" disabled={i >= deck.length - 1} onClick={() => go(i + 1)}>
              Next <Icon name="chevron" className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-soft" onClick={() => mark('learning')}>
              Still learning
            </button>
            <button type="button" className="btn-primary" onClick={() => mark('known')}>
              <Icon name="check" className="h-4 w-4" /> I know this
            </button>
          </div>
        </>
      )}
    </div>
  )
}
