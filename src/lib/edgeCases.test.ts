/** Phase 7 checks: calendar edge cases that streaks, goals and daily challenges rely on. */
import { addDays, dayKey, dayStart, daysBetween } from './dates'
import { bestStreak, currentStreak, type Activity } from '@/features/insights/activity'
import { dailyStreak } from '@/features/games/dailyResults'
import { dailyWord, miniSudoku, numberPuzzle } from '@/features/games/daily'

const ZONES = ['UTC', 'Asia/Colombo', 'Australia/Sydney', 'Australia/Lord_Howe', 'Australia/Adelaide', 'America/Havana', 'America/New_York', 'Europe/London', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']

describe('calendar edge cases', () => {
  it('every day of 2026 and 2027 starts on that day and lasts 23 to 25 hours, in every zone', () => {
    for (const tz of ZONES) {
      let key = '2026-01-01'
      while (key < '2028-01-01') {
        const start = dayStart(key, tz)
        const next = dayStart(addDays(key, 1), tz)
        expect(dayKey(start, tz)).toBe(key)
        expect(dayKey(start - 1, tz)).toBe(addDays(key, -1))
        const hours = (next - start) / 3_600_000
        expect(hours >= 23 && hours <= 25).toBe(true)
        key = addDays(key, 1)
      }
    }
  })

  it('handles leap days and year ends', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2028-01-01', '2029-01-01')).toBe(366)
    expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1)
  })

  it('a late-night session counts for the student’s own day, not the server’s', () => {
    const t = Date.UTC(2026, 11, 1, 14, 0) // 7:30 pm in Colombo, 1 am next day in Sydney, 9 am in New York
    expect(dayKey(t, 'Asia/Colombo')).toBe('2026-12-01')
    expect(dayKey(t, 'Australia/Sydney')).toBe('2026-12-02')
    expect(dayKey(t, 'America/New_York')).toBe('2026-12-01')
  })
})

describe('streak edge cases', () => {
  const goals = [{ day: '2026-01-01', kind: 'any' as const, target: 1 }]

  it('a streak carries across the new year and a leap day', () => {
    const a: Activity = { '2026-12-30': { l: 1 }, '2026-12-31': { q: 2 }, '2027-01-01': { c: 3 } }
    expect(currentStreak(a, goals, '2027-01-01')).toBe(3)
    expect(currentStreak(a, goals, '2027-01-02')).toBe(3)
    expect(currentStreak(a, goals, '2027-01-03')).toBe(0)
    const leap: Activity = { '2028-02-28': { l: 1 }, '2028-02-29': { l: 1 }, '2028-03-01': { l: 1 } }
    expect(bestStreak(leap, goals, '2028-03-10')).toBe(3)
  })

  it('days in the future (a wrong device clock) never add to a streak', () => {
    const a: Activity = { '2026-12-01': { l: 1 }, '2026-12-05': { l: 1 }, '2026-12-06': { l: 1 } }
    expect(bestStreak(a, goals, '2026-12-01')).toBe(1)
    expect(currentStreak(a, goals, '2026-12-01')).toBe(1)
  })

  it('a daily-challenge streak survives a month end', () => {
    const days = { '2026-11-29': { word: { solved: true, tries: 2 } }, '2026-11-30': { riddle: { solved: true, tries: 1 } }, '2026-12-01': { number: { solved: false, tries: 3 }, logic: { solved: true, tries: 1 } } }
    expect(dailyStreak(days, '2026-12-01')).toBe(3)
  })

  it('daily challenges depend only on the date, so two students in different zones on the same date get the same ones', () => {
    for (const d of ['2026-12-31', '2027-01-01', '2028-02-29']) {
      expect(dailyWord(d)).toBe(dailyWord(d))
      expect(numberPuzzle(d)).toEqual(numberPuzzle(d))
      expect(miniSudoku(d)).toEqual(miniSudoku(d))
    }
    expect(dailyWord('2026-12-31')).not.toBe(dailyWord('2027-01-01'))
  })
})
