import { useCallback, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useUnits } from '@/data/hooks'
import { accentVars } from '@/design/accents'
import { Bar, ErrorState, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { progress, useProgress } from '@/features/progress/store'
import { preferences, useDates, usePreferences } from '@/features/preferences/preferences'
import { addDays } from '@/lib/dates'
import { dueSummary, nextCard, remaining, scheduleOf } from '@/features/review/deck'
import { schedule, type Rating } from '@/features/review/scheduler'
import { ReviewCard } from '@/features/review/ReviewCard'
import { useStudyCards } from '@/features/review/useStudyCards'

const NEW_LIMITS = [0, 5, 10, 20, 30, 50]

/** Due Today: the flashcards spaced repetition says to review today, across all units or one. */
export function DueToday() {
  const [params, setParams] = useSearchParams()
  const unitFilter = params.get('unit') ?? 'all'
  const units = useUnits()
  const { cards, loading, error } = useStudyCards()
  const state = useProgress()
  const prefs = usePreferences()
  const dates = useDates()
  const [extraNew, setExtraNew] = useState(0)
  const [studying, setStudying] = useState(false)
  const [answeredThisSession, setAnsweredThisSession] = useState(0)

  const now = Date.now()
  const today = dates.today(now)
  const endOfToday = dates.dayStart(addDays(today, 1))
  const shown = useMemo(() => (unitFilter === 'all' ? cards : cards.filter((c) => c.unitId === unitFilter)), [cards, unitFilter])
  const d = dueSummary(shown, state, { now, today, endOfToday, newLimit: prefs.newCardsPerDay, extraNew })
  const left = remaining(d)
  const card = studying ? nextCard(d, now) : undefined
  const unitById = new Map((units.data ?? []).map((u) => [u.id, u]))
  const done = d.cardsToday
  const pct = done + left ? (done / (done + left)) * 100 : 0

  const rate = useCallback(
    (r: Rating) => {
      if (!card) return
      const t = Date.now()
      progress.recordReview(card.key, r, schedule(scheduleOf(progress.get(), card.key, t), r, t, dates.tz), dates.today(t))
      setAnsweredThisSession((n) => n + 1)
    },
    [card, dates],
  )

  if (loading) return <Shell><LoadingState label="Loading your flashcards" /></Shell>
  if (error) return <Shell><ErrorState message="Your flashcards could not be loaded." /></Shell>

  const label = (c: typeof card) => {
    if (!c) return ''
    const u = c.unitId ? unitById.get(c.unitId) : undefined
    return [u?.code, c.week && u ? (c.weekLabel ?? `${u.periodLabel} ${c.week}`) : null, c.kind === 'My card' ? state.decks[c.deckId ?? '']?.name : null].filter(Boolean).join(' · ')
  }

  return (
    <Shell>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Which unit">
        {[{ id: 'all', code: 'All units', accent: undefined as string | undefined }, ...(units.data ?? [])].map((u) => (
          <button
            key={u.id}
            type="button"
            aria-pressed={unitFilter === u.id}
            style={u.accent ? accentVars(u.accent as never) : undefined}
            onClick={() => {
              setParams(u.id === 'all' ? {} : { unit: u.id }, { replace: true })
              setExtraNew(0)
            }}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${unitFilter === u.id ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200' : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'}`}
          >
            {u.code}
          </button>
        ))}
      </div>

      <section aria-label="Today's flashcards" className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Due to review" value={d.due.length + d.learningNow.length} />
        <Stat label="New cards left" value={d.newCards.length} />
        <Stat label="Done today" value={done} hint={d.answeredToday !== done ? `${d.answeredToday} answers` : undefined} />
        <Stat label="Back later today" value={d.learningLater.length} />
      </section>
      <div className="mb-6">
        <div className="mb-1 flex justify-between text-sm text-slate-600 dark:text-slate-400">
          <span>Today's progress</span>
          <span>
            {done} done · {left} to go
          </span>
        </div>
        <Bar value={pct} label={`${Math.round(pct)}% of today's cards done`} />
      </div>

      {studying && card ? (
        <>
          <ReviewCard key={`${card.key}-${answeredThisSession}`} card={card} schedule={scheduleOf(state, card.key, now)} label={label(card)} now={now} tz={dates.tz} onRate={rate} />
          <div className="mt-6 flex justify-center">
            <button type="button" className="btn-ghost" onClick={() => setStudying(false)}>
              Pause and go back
            </button>
          </div>
        </>
      ) : left > 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <Icon name="cards" className="h-8 w-8 text-accent-600 dark:text-accent-400" />
          <p className="max-w-md text-[15px] leading-7 text-slate-600 dark:text-slate-400">
            {left} {left === 1 ? 'card is' : 'cards are'} ready. Read each card, try to remember the answer, then say how well you remembered. Cards you find hard come back sooner.
          </p>
          <button type="button" className="btn-primary" onClick={() => setStudying(true)}>
            <Icon name="play" className="h-4 w-4" /> {done ? 'Continue reviewing' : 'Start reviewing'}
          </button>
        </div>
      ) : (
        <div className="card p-8 text-center">
          <Icon name="trophy" className="mx-auto h-8 w-8 text-emerald-600" />
          <h2 className="mt-2 text-lg font-bold">{done ? "You're done for now" : 'Nothing due right now'}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-400">
            {d.learningLater.length
              ? `${d.learningLater.length} ${d.learningLater.length === 1 ? 'card comes' : 'cards come'} back later today, so check again in a little while.`
              : 'Come back tomorrow for your next cards. Want to keep going?'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {shown.length > 0 && (
              <button
                type="button"
                className="btn-soft"
                onClick={() => {
                  setExtraNew((n) => n + 10)
                  setStudying(true)
                }}
              >
                Learn 10 more new cards
              </button>
            )}
            <Link to="/review/decks" className="btn-ghost">
              My flashcard decks
            </Link>
          </div>
        </div>
      )}

      <details className="mt-8 text-sm text-slate-600 dark:text-slate-400">
        <summary className="cursor-pointer font-semibold">How this works and settings</summary>
        <div className="mt-3 space-y-3 leading-6">
          <p>
            This uses <strong>spaced repetition</strong>: each card comes back just before you are likely to forget it. Cards you mark <strong>Again</strong> return in 10 minutes. <strong>Hard</strong>,{' '}
            <strong>Good</strong> and <strong>Easy</strong> push the card further away each time, and the gap grows faster for cards you find easy. Your answers are saved to your account, so every device shows the same cards.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="new-per-day">New cards per day</label>
            <select id="new-per-day" className="input !w-auto" value={prefs.newCardsPerDay} onChange={(e) => preferences.update({ newCardsPerDay: Number(e.target.value) })}>
              {[...new Set([...NEW_LIMITS, prefs.newCardsPerDay])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
            </select>
          </div>
          <p>Keyboard: Space shows the answer, then 1 = Again, 2 = Hard, 3 = Good, 4 = Easy.</p>
        </div>
      </details>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader
        eyebrow="Flashcards"
        title="Due today"
        actions={
          <Link to="/review/decks" className="btn-soft">
            <Icon name="layers" className="h-4 w-4" /> My decks
          </Link>
        }
      >
        Review the cards that are due across your units. A few minutes every day helps you remember far more than one long session before a quiz.
      </PageHeader>
      {children}
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="card px-4 py-3">
      <div className="text-2xl font-extrabold tabular-nums">{value}</div>
      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</div>
      {hint && <div className="text-[11px] text-slate-400">{hint}</div>}
    </div>
  )
}

