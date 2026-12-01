import { progress } from '@/features/progress/store'
import { BREAK, focus, remainingSeconds } from './timer'

beforeEach(() => {
  progress.reset()
  focus.stop()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
})
afterEach(() => vi.useRealTimers())

describe('focus timer', () => {
  it('counts real time, pauses, and saves a completed session', () => {
    focus.start(25, { label: 'Elasticity', unitId: 'eco100' })
    vi.advanceTimersByTime(10 * 60_000)
    expect(remainingSeconds(focus.get()!)).toBe(15 * 60)
    focus.pause()
    vi.advanceTimersByTime(30 * 60_000) // paused time does not count
    expect(remainingSeconds(focus.get()!)).toBe(15 * 60)
    focus.resume()
    vi.advanceTimersByTime(16 * 60_000)
    expect(focus.tick()).toBe(true)
    expect(focus.get()).toBeNull()
    const [s] = progress.get().focus
    expect(s).toMatchObject({ label: 'Elasticity', unitId: 'eco100', plannedSeconds: 1500, focusedSeconds: 1500, completed: true })
    expect(focus.finished()).toMatchObject({ minutes: 25 })
  })

  it('ending early saves the minutes done; under a minute is not saved', () => {
    focus.start(25)
    vi.advanceTimersByTime(30_000)
    focus.stop()
    expect(progress.get().focus).toHaveLength(0)
    focus.start(25)
    vi.advanceTimersByTime(5 * 60_000)
    focus.stop()
    expect(progress.get().focus[0]).toMatchObject({ focusedSeconds: 300, completed: false })
  })

  it('breaks are timed but not counted as focus', () => {
    focus.start(5, { label: BREAK })
    vi.advanceTimersByTime(6 * 60_000)
    focus.tick()
    expect(progress.get().focus).toHaveLength(0)
    expect(focus.finished()).toBeNull()
  })
})
