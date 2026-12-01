import { addDays, dayKey, dayStart } from '@/lib/dates'

/**
 * Spaced repetition using the SM-2 method (the approach Anki is built on), with four answers.
 *
 * Every card remembers an "ease" (how easy it has been for you, starting at 2.5) and an
 * "interval" (days until it comes back). Each answer changes them:
 *
 *   Again  you forgot: the card comes back in 10 minutes and its ease drops.
 *   Hard   you remembered with effort: a short gap (about 1.2× the last one) and ease drops a little.
 *   Good   you remembered: the gap grows by the card's ease (about 2.5× the last one).
 *   Easy   you knew it at once: the biggest gap, and ease goes up.
 *
 * New cards first go through a short "learning" step (10 minutes) before they start growing in
 * days. Gaps measured in days always end at the start of a calendar day in the student's time zone,
 * so a card due "tomorrow" is due from midnight, wherever the student is.
 */
export type Rating = 'again' | 'hard' | 'good' | 'easy'
export const RATINGS: Rating[] = ['again', 'hard', 'good', 'easy']

export interface CardSchedule {
  state: 'learning' | 'review' | 'relearning'
  /** When the card is next due (ms). */
  due: number
  /** Days between reviews once learnt (0 while learning). */
  interval: number
  ease: number
  /** Times answered. */
  reps: number
  /** Times forgotten after it was learnt. */
  lapses: number
  /** Which learning step the card is on. */
  step: number
  /** When it was last answered (ms). */
  last?: number | null
}

const MIN = 60_000
/** Learning steps for new cards, and for learnt cards that were forgotten. */
export const LEARNING_STEPS_MIN = [10]
export const RELEARNING_STEPS_MIN = [10]
export const GRADUATING_INTERVAL = 1
export const EASY_INTERVAL = 4
export const START_EASE = 2.5
export const MIN_EASE = 1.3
export const MAX_EASE = 5
export const MAX_INTERVAL = 365
/** Cards in learning that are due within this time are shown now, so a session does not stall. */
export const LEARN_AHEAD_MS = 20 * MIN

const clampEase = (e: number) => Math.min(MAX_EASE, Math.max(MIN_EASE, Math.round(e * 100) / 100))
const clampInterval = (d: number) => Math.min(MAX_INTERVAL, Math.max(1, Math.round(d)))

/** Due at the start of the day `days` from the day of `now`, in time zone `tz`. */
const dueInDays = (now: number, days: number, tz: string) => dayStart(addDays(dayKey(now, tz), days), tz)

/** The schedule after answering a card. `prev` is undefined for a card seen for the first time. */
export function schedule(prev: CardSchedule | undefined, rating: Rating, now: number, tz: string): CardSchedule {
  const base: CardSchedule = prev ?? { state: 'learning', due: now, interval: 0, ease: START_EASE, reps: 0, lapses: 0, step: 0 }
  const next = { ...base, reps: base.reps + 1, last: now }

  if (base.state === 'learning' || base.state === 'relearning') {
    const steps = base.state === 'learning' ? LEARNING_STEPS_MIN : RELEARNING_STEPS_MIN
    // A relearnt card goes back to the shorter gap it was given when it was forgotten.
    const graduate = (days: number) => ({ ...next, state: 'review' as const, step: 0, interval: days, due: dueInDays(now, days, tz) })
    switch (rating) {
      case 'again':
        return { ...next, step: 0, due: now + steps[0] * MIN }
      case 'hard': {
        const cur = steps[Math.min(base.step, steps.length - 1)]
        return { ...next, due: now + Math.round(cur * 1.5) * MIN }
      }
      case 'good':
        if (base.step + 1 < steps.length) return { ...next, step: base.step + 1, due: now + steps[base.step + 1] * MIN }
        return graduate(base.state === 'learning' ? GRADUATING_INTERVAL : Math.max(1, base.interval))
      case 'easy':
        return graduate(base.state === 'learning' ? EASY_INTERVAL : Math.max(1, base.interval) + 1)
    }
  }

  // A learnt card. Reviewing late counts some of the extra time, because remembering after a longer
  // gap shows the memory is stronger.
  const late = Math.max(0, (now - base.due) / 86_400_000)
  const I = Math.max(1, base.interval)
  switch (rating) {
    case 'again': {
      const lapseInterval = clampInterval(I * 0.5)
      return { ...next, state: 'relearning', step: 0, lapses: base.lapses + 1, ease: clampEase(base.ease - 0.2), interval: lapseInterval, due: now + RELEARNING_STEPS_MIN[0] * MIN }
    }
    case 'hard': {
      const interval = clampInterval(Math.max(I + 1, (I + late / 4) * 1.2))
      return { ...next, ease: clampEase(base.ease - 0.15), interval, due: dueInDays(now, interval, tz) }
    }
    case 'good': {
      const hard = clampInterval(Math.max(I + 1, I * 1.2))
      const interval = clampInterval(Math.max(hard + 1, (I + late / 2) * base.ease))
      return { ...next, interval, due: dueInDays(now, interval, tz) }
    }
    case 'easy': {
      const good = clampInterval(Math.max(I + 2, (I + late / 2) * base.ease))
      const interval = clampInterval(Math.max(good + 1, (I + late) * base.ease * 1.3))
      return { ...next, ease: clampEase(base.ease + 0.15), interval, due: dueInDays(now, interval, tz) }
    }
  }
}

/** A short label for when a card would come back, e.g. "10 min", "1 day", "3 wk". */
export function describeGap(from: number, to: number): string {
  const mins = Math.max(1, Math.round((to - from) / MIN))
  if (mins < 60) return `${mins} min`
  const hours = Math.round(mins / 60)
  if (hours < 20) return `${hours} h`
  const days = Math.max(1, Math.round((to - from) / 86_400_000))
  if (days < 21) return days === 1 ? '1 day' : `${days} days`
  if (days < 60) return `${Math.round(days / 7)} wk`
  if (days < 365) return `${Math.round(days / 30)} mo`
  return `${Math.round((days / 365) * 10) / 10} yr`
}

/** What each answer would do to this card right now, for the labels on the buttons. */
export function preview(prev: CardSchedule | undefined, now: number, tz: string): Record<Rating, string> {
  return Object.fromEntries(
    RATINGS.map((r) => {
      const s = schedule(prev, r, now, tz)
      // Day gaps are shown in days: a card due "tomorrow" may be only hours away late at night.
      return [r, s.state === 'review' ? describeGap(0, s.interval * 86_400_000) : describeGap(now, s.due)]
    }),
  ) as Record<Rating, string>
}

/** Turns an old "known / still learning" mark into a starting schedule, for marks made on this device only. */
export function fromLegacyMark(mark: 'known' | 'learning' | undefined, now: number): CardSchedule | undefined {
  if (!mark) return undefined
  return mark === 'known'
    ? { state: 'review', due: now, interval: 3, ease: START_EASE, reps: 1, lapses: 0, step: 0 }
    : { state: 'learning', due: now, interval: 0, ease: START_EASE, reps: 0, lapses: 0, step: 0 }
}
