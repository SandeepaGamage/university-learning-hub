import { addResult, games, mergeBests, validScore } from './games'

describe('personal bests', () => {
  beforeEach(() => games.reset())

  it('keeps the better score in each direction and says when it is new', () => {
    expect(games.record('2048', 500)).toBe(true)
    expect(games.record('2048', 300)).toBe(false)
    expect(games.record('reaction', 300)).toBe(true)
    expect(games.record('reaction', 250)).toBe(true)
    expect(games.record('ttt', 1)).toBe(false)
    expect(games.get().bests).toMatchObject({ '2048': { best: 500, plays: 2, total: 800 }, reaction: { best: 250, plays: 2 }, ttt: { total: 1 } })
    expect(games.get().pending).toHaveLength(5)
  })

  it('ignores results outside the limits', () => {
    expect(validScore('reaction', 20)).toBe(false)
    expect(validScore('memory', 7.5)).toBe(false)
    expect(games.record('memory', 2)).toBe(false)
    expect(games.get().bests.memory).toBeUndefined()
  })

  it('merges with the account, keeping the better best', () => {
    const local = addResult({}, { game: 'memory', score: 20, at: 1 })
    const merged = mergeBests(local, { memory: { best: 14, plays: 5, total: 90, at: 2 }, snake: { best: 9, plays: 1, total: 9, at: 2 } })
    expect(merged).toEqual({ memory: { best: 14, plays: 5, total: 90, at: 2 }, snake: { best: 9, plays: 1, total: 9, at: 2 } })
  })
})
