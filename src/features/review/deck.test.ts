import { emptyProgress, type ProgressState } from '@/features/progress/store'
import { dueSummary, nextCard, remaining, type StudyCard } from './deck'
import type { CardSchedule } from './scheduler'

const now = Date.UTC(2026, 11, 1, 4, 0)
const endOfToday = Date.UTC(2026, 11, 1, 18, 30) // midnight in Colombo
const today = '2026-12-01'
const card = (key: string): StudyCard => ({ key, unitId: 'eco100', front: key, back: key, kind: 'Definition', week: 1 })
const sch = (over: Partial<CardSchedule>): CardSchedule => ({ state: 'review', due: now, interval: 3, ease: 2.5, reps: 2, lapses: 0, step: 0, ...over })
const state = (over: Partial<ProgressState>): ProgressState => ({ ...emptyProgress(), ...over })

describe('due today', () => {
  const cards = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(card)

  it('sorts cards into learning, due, later and new, and shows learning cards first', () => {
    const s = state({
      schedules: {
        a: sch({ due: now - 86_400_000 * 2 }), // overdue
        b: sch({ due: now + 3_600_000 }), // due later today: still today's work
        c: sch({ due: endOfToday + 1 }), // tomorrow
        d: sch({ state: 'learning', interval: 0, due: now + 5 * 60_000 }), // within 20 min: show now
        e: sch({ state: 'relearning', due: now + 3 * 3_600_000 }), // later today
      },
    })
    const d = dueSummary(cards, s, { now, today, endOfToday, newLimit: 20 })
    expect(d.learningNow.map((c) => c.key)).toEqual(['d'])
    expect(d.due.map((c) => c.key)).toEqual(['a', 'b'])
    expect(d.learningLater.map((c) => c.key)).toEqual(['e'])
    expect(d.newCards.map((c) => c.key)).toEqual(['f', 'g'])
    // 'd' is not due for 5 more minutes, so the overdue review comes first.
    expect(nextCard(d, now)?.key).toBe('a')
    expect(nextCard(d, now + 6 * 60_000)?.key).toBe('d')
    expect(nextCard({ ...d, due: [], newCards: [] }, now)?.key).toBe('d')
    expect(remaining(d)).toBe(5)
  })

  it('limits new cards per day, counting the ones already started today, and allows extra', () => {
    const s = state({
      schedules: { a: sch({ reps: 1, due: endOfToday + 10 }) },
      reviews: [{ id: '1', key: 'a', rating: 'good', at: now - 1000, day: today }],
    })
    const d = dueSummary(cards, s, { now, today, endOfToday, newLimit: 3 })
    expect(d.newStartedToday).toBe(1)
    expect(d.newCards.map((c) => c.key)).toEqual(['b', 'c'])
    expect(dueSummary(cards, s, { now, today, endOfToday, newLimit: 3, extraNew: 2 }).newCards).toHaveLength(4)
    expect(d.answeredToday).toBe(1)
  })

  it('a card reviewed on an earlier day does not count as new today', () => {
    const s = state({
      schedules: { a: sch({ reps: 2, due: endOfToday + 10 }) },
      reviews: [
        { id: '2', key: 'a', rating: 'good', at: now - 1000, day: today },
        { id: '1', key: 'a', rating: 'good', at: now - 86_400_000, day: '2026-11-30' },
      ],
    })
    expect(dueSummary(cards, s, { now, today, endOfToday, newLimit: 3 }).newStartedToday).toBe(0)
  })

  it('old "still learning" marks show up as due', () => {
    const d = dueSummary(cards, state({ cards: { g: 'learning' } }), { now, today, endOfToday, newLimit: 0 })
    expect(d.learningNow.map((c) => c.key)).toEqual(['g'])
  })
})
