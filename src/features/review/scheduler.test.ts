import { dayKey, dayStart } from '@/lib/dates'
import { fromLegacyMark, preview, schedule, type CardSchedule } from './scheduler'

const tz = 'Asia/Colombo'
const now = Date.UTC(2026, 11, 1, 4, 0) // 1 Dec 2026, 9:30 am in Colombo
const day = (s: CardSchedule) => dayKey(s.due, tz)

describe('spaced repetition (SM-2)', () => {
  it('a new card: Again comes back in 10 minutes, Good tomorrow, Easy in 4 days', () => {
    expect(schedule(undefined, 'again', now, tz)).toMatchObject({ state: 'learning', due: now + 10 * 60_000, reps: 1 })
    expect(schedule(undefined, 'hard', now, tz).due).toBe(now + 15 * 60_000)
    const good = schedule(undefined, 'good', now, tz)
    expect(good).toMatchObject({ state: 'review', interval: 1 })
    expect(day(good)).toBe('2026-12-02')
    expect(good.due).toBe(dayStart('2026-12-02', tz))
    expect(schedule(undefined, 'easy', now, tz)).toMatchObject({ state: 'review', interval: 4 })
  })

  it('gaps grow with each Good answer, faster with Easy, slower with Hard', () => {
    let s = schedule(undefined, 'good', now, tz) // 1 day
    let t = s.due
    s = schedule(s, 'good', t, tz)
    expect(s.interval).toBe(3)
    t = s.due
    s = schedule(s, 'good', t, tz)
    expect(s.interval).toBe(8) // 3 × 2.5 = 7.5
    const easy = schedule(s, 'easy', s.due, tz)
    const good = schedule(s, 'good', s.due, tz)
    const hard = schedule(s, 'hard', s.due, tz)
    expect(easy.interval).toBeGreaterThan(good.interval)
    expect(good.interval).toBeGreaterThan(hard.interval)
    expect(hard.interval).toBeGreaterThan(s.interval)
    expect(easy.ease).toBeCloseTo(2.65)
    expect(hard.ease).toBeCloseTo(2.35)
  })

  it('forgetting a learnt card: back in 10 minutes, fewer days next time, and lower ease', () => {
    const learnt: CardSchedule = { state: 'review', due: now, interval: 20, ease: 2.5, reps: 5, lapses: 0, step: 0 }
    const lapse = schedule(learnt, 'again', now, tz)
    expect(lapse).toMatchObject({ state: 'relearning', lapses: 1, interval: 10, ease: 2.3, due: now + 10 * 60_000 })
    const back = schedule(lapse, 'good', lapse.due, tz)
    expect(back).toMatchObject({ state: 'review', interval: 10 })
  })

  it('ease never drops below 1.3, and gaps stop at a year', () => {
    let s: CardSchedule = { state: 'review', due: now, interval: 300, ease: 1.35, reps: 9, lapses: 3, step: 0 }
    s = schedule(s, 'hard', now, tz)
    expect(s.ease).toBe(1.3)
    s = schedule({ ...s, ease: 3 }, 'easy', now, tz)
    expect(s.interval).toBe(365)
  })

  it('button labels say when the card would come back', () => {
    expect(preview(undefined, now, tz)).toEqual({ again: '10 min', hard: '15 min', good: '1 day', easy: '4 days' })
    // Late at night a "1 day" card is still labelled 1 day, even though tomorrow starts soon.
    const late = Date.UTC(2026, 11, 1, 18, 20) // 11:50 pm in Colombo
    expect(preview(undefined, late, tz).good).toBe('1 day')
  })

  it('old "known / still learning" marks become a starting schedule', () => {
    expect(fromLegacyMark('known', now)).toMatchObject({ state: 'review', interval: 3 })
    expect(fromLegacyMark('learning', now)).toMatchObject({ state: 'learning' })
    expect(fromLegacyMark(undefined, now)).toBeUndefined()
  })
})
