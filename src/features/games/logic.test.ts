import { canMove, computerMove, countSolutions, flipMemory, markGuess, memoryDone, move2048, newMemory, newMines, newSnake, newSudoku, revealMine, seeded, slideRow, stepSnake, sudokuClashes, toggleFlag, turnSnake, winner, letterStates, type Cell, type Snake, type Tiles } from './logic'

describe('2048', () => {
  it('slides and merges each pair once', () => {
    expect(slideRow([2, 2, 2, 2])).toEqual({ row: [4, 4, 0, 0], gained: 8 })
    expect(slideRow([0, 2, 0, 2])).toEqual({ row: [4, 0, 0, 0], gained: 4 })
    expect(slideRow([4, 2, 2, 0])).toEqual({ row: [4, 4, 0, 0], gained: 4 })
    expect(slideRow([2, 4, 8, 16])).toEqual({ row: [2, 4, 8, 16], gained: 0 })
  })
  it('scores, adds a tile, and ends when stuck', () => {
    const t: Tiles = { cells: [2, 2, 0, 0, ...Array(12).fill(0)], score: 0, won: false, over: false }
    const next = move2048(t, 'left', seeded(1))
    expect(next.score).toBe(4)
    expect(next.cells[0]).toBe(4)
    expect(next.cells.filter(Boolean)).toHaveLength(2)
    // A move that changes nothing does nothing.
    const still = { ...t, cells: [2, 4, 2, 4, ...Array(12).fill(0)] }
    expect(move2048(still, 'left')).toBe(still)
    expect(canMove([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2])).toBe(false)
    expect(canMove([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 4])).toBe(true)
    // Filling the last gap with a 2 leaves no move.
    const end = move2048({ cells: [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 0, 4, 2, 4], score: 0, won: false, over: false }, 'left', () => 0)
    expect(end.cells.slice(12)).toEqual([4, 2, 4, 2])
    expect(end.over).toBe(true)
  })
})

describe('snake', () => {
  it('moves, cannot reverse, grows on food and dies at the wall', () => {
    let s = newSnake(5, seeded(3))
    expect(turnSnake(s, 'left').next).toBe('right')
    s = { ...s, food: s.body[0]! + 1 }
    s = stepSnake(s, seeded(3))
    expect(s.score).toBe(1)
    expect(s.body).toHaveLength(4)
    while (!s.over) s = stepSnake({ ...s, food: -2 })
    expect(s.over).toBe(true)
  })
  it('dies when it runs into itself', () => {
    let s: Snake = { ...newSnake(7), body: [24, 23, 22, 15, 16, 17, 18], dir: 'right', next: 'up', food: 0 }
    s = stepSnake(s)
    expect(s.over).toBe(true)
  })
})

describe('sudoku', () => {
  it('makes puzzles with exactly one answer', () => {
    const { puzzle, solution } = newSudoku('medium', seeded(42))
    expect(countSolutions(puzzle)).toBe(1)
    expect(puzzle.filter(Boolean).length).toBeGreaterThanOrEqual(32)
    expect(sudokuClashes(solution).size).toBe(0)
    puzzle.forEach((v, i) => v && expect(solution[i]).toBe(v))
  })
  it('finds clashes', () => {
    const g = Array(81).fill(0)
    g[0] = 5
    g[8] = 5
    g[40] = 3
    expect([...sudokuClashes(g)].sort((a, b) => a - b)).toEqual([0, 8])
  })
})

describe('minesweeper', () => {
  it('the first square is always safe and opens an area', () => {
    for (let seed = 1; seed < 20; seed++) {
      const m = revealMine(newMines(), 40, seeded(seed))
      expect(m.lost).toBe(false)
      expect(m.mine!.filter(Boolean)).toHaveLength(10)
      expect(m.open.filter(Boolean).length).toBeGreaterThan(1)
    }
  })
  it('flags block opening, a mine loses, and opening everything else wins', () => {
    let m = revealMine(newMines(), 0, seeded(7))
    const mine = m.mine!.findIndex(Boolean)
    expect(revealMine(toggleFlag(m, mine), mine).lost).toBe(false)
    expect(revealMine(m, mine).lost).toBe(true)
    m.mine!.forEach((isMine, i) => {
      if (!isMine) m = revealMine(m, i)
    })
    expect(m.won).toBe(true)
  })
})

describe('memory match', () => {
  it('counts a move per pair turned and keeps matches', () => {
    let g = newMemory(2, seeded(5))
    const first = g.cards[0]!.face
    const twin = g.cards.findIndex((c, i) => i > 0 && c.face === first)
    const other = g.cards.findIndex((c) => c.face !== first)
    g = flipMemory(flipMemory(g, 0), other)
    expect(g.moves).toBe(1)
    expect(g.cards.some((c) => c.matched)).toBe(false)
    g = flipMemory(flipMemory({ ...g, up: [] }, 0), twin)
    expect(g.moves).toBe(2)
    expect(g.cards[0]!.matched && g.cards[twin]!.matched).toBe(true)
    const rest = g.cards.flatMap((c, i) => (c.matched ? [] : [i]))
    g = flipMemory(flipMemory(g, rest[0]!), rest[1]!)
    expect(memoryDone(g)).toBe(true)
  })
})

describe('word guess', () => {
  it('marks letters, counting repeated letters correctly', () => {
    expect(markGuess('crane', 'crane')).toEqual(['right', 'right', 'right', 'right', 'right'])
    expect(markGuess('speed', 'abide')).toEqual(['absent', 'absent', 'present', 'absent', 'present'])
    expect(markGuess('eerie', 'there')).toEqual(['present', 'absent', 'present', 'absent', 'right'])
    expect(letterStates(['speed', 'abide'], 'abide')).toMatchObject({ a: 'right', e: 'right', s: 'absent' })
  })
})

describe('tic-tac-toe', () => {
  it('finds a winner or a draw', () => {
    expect(winner(['X', 'X', 'X', null, 'O', 'O', null, null, null])).toEqual({ who: 'X', line: [0, 1, 2] })
    expect(winner(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'])).toBe('draw')
  })
  it('the hard computer wins when it can and blocks a win', () => {
    const b: Cell[] = ['O', 'O', null, 'X', 'X', null, 'X', null, null]
    expect(computerMove(b, 'O', 'hard')).toBe(2)
    const block: Cell[] = ['X', 'X', null, null, 'O', null, null, null, null]
    expect(computerMove(block, 'O', 'hard')).toBe(2)
  })
})
