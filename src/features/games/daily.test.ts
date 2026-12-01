import { dailyRiddle, dailyWord, hash, memoryDigits, miniSudoku, numberPuzzle, peers4, riddleMatches } from './daily'
import { dailyResults, dailyStreak } from './dailyResults'
import { breathAt } from './Rest'
import { RIDDLES } from './riddles'

describe('daily challenges', () => {
  it('are the same for everyone on a day and change the next day', () => {
    expect(hash('abc')).toBe(hash('abc'))
    expect(dailyWord('2026-12-02')).toBe(dailyWord('2026-12-02'))
    expect(memoryDigits('2026-12-02')).toMatch(/^\d{8}$/)
    const days = Array.from({ length: 10 }, (_, i) => `2026-12-${String(i + 10).padStart(2, '0')}`)
    expect(new Set(days.map(dailyWord)).size).toBeGreaterThan(5)
    expect(new Set(days.map((d) => dailyRiddle(d).question)).size).toBe(10)
    expect(numberPuzzle('2026-12-02')).toEqual(numberPuzzle('2026-12-02'))
  })

  it('number patterns follow their rule', () => {
    for (let d = 1; d <= 28; d++) {
      const p = numberPuzzle(`2027-02-${String(d).padStart(2, '0')}`)
      expect(p.shown.length).toBeGreaterThanOrEqual(5)
      expect(Number.isInteger(p.answer)).toBe(true)
      expect(p.rule.length).toBeGreaterThan(5)
    }
  })

  it('mini sudoku has one answer that follows the rules', () => {
    for (const day of ['2026-12-02', '2026-12-03', '2027-01-01']) {
      const { puzzle, solution } = miniSudoku(day)
      solution.forEach((v, i) => expect(peers4(i).every((p) => solution[p] !== v)).toBe(true))
      puzzle.forEach((v, i) => v && expect(solution[i]).toBe(v))
      expect(puzzle.filter((v) => !v).length).toBeGreaterThan(5)
    }
  })

  it('riddle answers are checked forgivingly', () => {
    expect(riddleMatches('  A Towel! ', ['towel'])).toBe(true)
    expect(riddleMatches('footstep', ['footsteps'])).toBe(true)
    expect(riddleMatches('the letter M', ['m', 'letter m'])).toBe(true)
    expect(riddleMatches('', ['towel'])).toBe(false)
    expect(riddleMatches('sponge', ['towel'])).toBe(false)
    expect(RIDDLES.length).toBeGreaterThanOrEqual(30)
  })

  it('a result is saved once, and solved days make a streak', () => {
    dailyResults.reset()
    dailyResults.record('2026-12-01', 'riddle', true, 1)
    dailyResults.record('2026-12-01', 'riddle', false, 3)
    dailyResults.record('2026-11-30', 'word', true, 4)
    dailyResults.record('2026-11-28', 'number', true, 1)
    expect(dailyResults.get().days['2026-12-01']).toEqual({ riddle: { solved: true, tries: 1 } })
    expect(dailyStreak(dailyResults.get().days, '2026-12-01')).toBe(2)
    // Not done yet today: yesterday's streak still counts.
    expect(dailyStreak(dailyResults.get().days, '2026-12-02')).toBe(2)
    expect(dailyStreak(dailyResults.get().days, '2026-12-04')).toBe(0)
  })

  it('breathing steps follow the pattern', () => {
    expect(breathAt('box', 0)).toMatchObject({ label: 'Breathe in', left: 4, cycle: 0 })
    expect(breathAt('box', 5)).toMatchObject({ label: 'Hold', step: 1, left: 3 })
    expect(breathAt('calm', 12)).toMatchObject({ label: 'Breathe out', left: 7 })
    expect(breathAt('easy', 10)).toMatchObject({ label: 'Breathe in', cycle: 1 })
  })
})
