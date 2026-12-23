import type { WeekMaterials } from '@/data/repository'
import type { ProgressState } from '@/features/progress/store'
import { cardUnit } from '@/features/progress/store'
import { LEARN_AHEAD_MS, fromLegacyMark, type CardSchedule } from './scheduler'

/** A card that can be reviewed: a key term, a concept card from a lesson week, or one of the student's own. */
export interface StudyCard {
  key: string
  unitId: string | null
  front: string
  back: string
  kind: 'Definition' | 'Concept' | 'My card'
  week?: number
  /** The week's own name when it is not a teaching week, e.g. "Assessment 2". */
  weekLabel?: string
  deckId?: string
}

/** Built-in cards for one unit, in teaching order: week by week, key terms then concept cards. */
export function builtInCards(unitId: string, materials: WeekMaterials[]): StudyCard[] {
  return [...materials]
    .sort((a, b) => a.number - b.number)
    .flatMap((w) => [
      ...w.glossary.map((g) => ({ key: g.key, unitId, front: g.term, back: g.definition, kind: 'Definition' as const, week: w.number, weekLabel: w.label })),
      ...w.flashcards.map((c) => ({ key: c.key, unitId, front: c.front, back: c.back, kind: 'Concept' as const, week: w.number, weekLabel: w.label })),
    ])
}

/** The student's own cards, oldest first. */
export function personalCards(s: ProgressState): StudyCard[] {
  return Object.entries(s.pcards)
    .sort(([, a], [, b]) => a.createdAt - b.createdAt)
    .map(([id, c]) => ({ key: `p.${id}`, unitId: cardUnit(s, `p.${id}`), front: c.front, back: c.back, kind: 'My card' as const, deckId: c.deck }))
}

/** A card's schedule, or a starting one from an old "known / still learning" mark made on this device. */
export const scheduleOf = (s: ProgressState, key: string, now: number): CardSchedule | undefined => s.schedules[key] ?? fromLegacyMark(s.cards[key], now)

export interface DueSummary {
  /** Cards in learning that are due now (or within a few minutes), soonest first, with when they are due. */
  learningNow: (StudyCard & { dueAt: number })[]
  /** Cards in learning that come back later today. */
  learningLater: StudyCard[]
  /** Learnt cards due today or overdue, most overdue first. */
  due: StudyCard[]
  /** Never-seen cards still allowed today, in teaching order. */
  newCards: StudyCard[]
  /** Answers given today, and how many different cards. */
  answeredToday: number
  cardsToday: number
  /** New cards started today. */
  newStartedToday: number
}

/**
 * What is due today. `endOfToday` is when tomorrow starts in the student's time zone. New cards are
 * limited per day (`newLimit` plus any extra the student asked for).
 */
export function dueSummary(cards: StudyCard[], s: ProgressState, opts: { now: number; today: string; endOfToday: number; newLimit: number; extraNew?: number }): DueSummary {
  const { now, today, endOfToday } = opts
  const todays = s.reviews.filter((r) => r.day === today)
  const todayKeys = new Set(todays.map((r) => r.key))
  // A card counts as started today if every answer it has ever had was given today.
  const earlier = new Set(s.reviews.filter((r) => r.day !== today).map((r) => r.key))
  const newStartedToday = [...todayKeys].filter((k) => !earlier.has(k) && (s.schedules[k]?.reps ?? 0) <= todays.filter((r) => r.key === k).length).length

  const learningNow: { c: StudyCard; due: number }[] = []
  const learningLater: StudyCard[] = []
  const due: { c: StudyCard; due: number }[] = []
  const fresh: StudyCard[] = []
  for (const c of cards) {
    const sch = scheduleOf(s, c.key, now)
    if (!sch) fresh.push(c)
    else if (sch.state !== 'review') {
      if (sch.due <= now + LEARN_AHEAD_MS) learningNow.push({ c, due: sch.due })
      else if (sch.due < endOfToday) learningLater.push(c)
    } else if (sch.due < endOfToday) due.push({ c, due: sch.due })
  }
  const allowed = Math.max(0, opts.newLimit - newStartedToday) + (opts.extraNew ?? 0)
  return {
    learningNow: learningNow.sort((a, b) => a.due - b.due).map((x) => ({ ...x.c, dueAt: x.due })),
    learningLater,
    due: due.sort((a, b) => a.due - b.due).map((x) => x.c),
    newCards: fresh.slice(0, allowed),
    answeredToday: todays.length,
    cardsToday: todayKeys.size,
    newStartedToday,
  }
}

/**
 * The next card to show: learning cards whose time has come, then reviews, then new cards. A card
 * answered "Again" a moment ago waits its 10 minutes unless nothing else is left.
 */
export function nextCard(d: DueSummary, now: number): StudyCard | undefined {
  return d.learningNow.find((c) => c.dueAt <= now) ?? d.due[0] ?? d.newCards[0] ?? d.learningNow[0]
}

/** Cards still to do today (not counting learning cards that come back later). */
export const remaining = (d: DueSummary) => d.learningNow.length + d.due.length + d.newCards.length
