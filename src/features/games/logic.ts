/**
 * The rules of the Break Room games, kept apart from the screens so they can be tested.
 * Every function is pure: it takes a state (and, where needed, a random number source) and
 * returns a new state.
 */
export type Rand = () => number
const pick = <T,>(xs: T[], rand: Rand): T => xs[Math.floor(rand() * xs.length)]!

export function shuffle<T>(xs: T[], rand: Rand = Math.random): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

/** A repeatable random number source, so a puzzle can be rebuilt from its seed. */
export function seeded(seed: number): Rand {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------- 2048

export type Dir = 'up' | 'down' | 'left' | 'right'
export interface Tiles {
  /** 16 numbers, row by row; 0 is an empty square. */
  cells: number[]
  score: number
  won: boolean
  over: boolean
}

export function addTile(cells: number[], rand: Rand = Math.random): number[] {
  const empty = cells.flatMap((v, i) => (v ? [] : [i]))
  if (!empty.length) return cells
  const out = [...cells]
  out[pick(empty, rand)] = rand() < 0.9 ? 2 : 4
  return out
}

export function new2048(rand: Rand = Math.random): Tiles {
  return { cells: addTile(addTile(Array(16).fill(0), rand), rand), score: 0, won: false, over: false }
}

/** Slide one row towards its start, merging equal neighbours once. */
export function slideRow(row: number[]): { row: number[]; gained: number } {
  const vals = row.filter(Boolean)
  const out: number[] = []
  let gained = 0
  for (let i = 0; i < vals.length; i++) {
    if (vals[i] === vals[i + 1]) {
      out.push(vals[i]! * 2)
      gained += vals[i]! * 2
      i++
    } else out.push(vals[i]!)
  }
  while (out.length < row.length) out.push(0)
  return { row: out, gained }
}

const LINES: Record<Dir, number[][]> = {
  left: [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => r * 4 + c)),
  right: [0, 1, 2, 3].map((r) => [3, 2, 1, 0].map((c) => r * 4 + c)),
  up: [0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((r) => r * 4 + c)),
  down: [0, 1, 2, 3].map((c) => [3, 2, 1, 0].map((r) => r * 4 + c)),
}

export function canMove(cells: number[]): boolean {
  return (Object.keys(LINES) as Dir[]).some((d) => LINES[d].some((line) => slideRow(line.map((i) => cells[i]!)).row.some((v, k) => v !== cells[line[k]!])))
}

export function move2048(t: Tiles, dir: Dir, rand: Rand = Math.random): Tiles {
  if (t.over) return t
  const cells = [...t.cells]
  let gained = 0
  for (const line of LINES[dir]) {
    const r = slideRow(line.map((i) => t.cells[i]!))
    gained += r.gained
    line.forEach((i, k) => (cells[i] = r.row[k]!))
  }
  if (cells.every((v, i) => v === t.cells[i])) return t
  const next = addTile(cells, rand)
  return { cells: next, score: t.score + gained, won: t.won || next.includes(2048), over: !canMove(next) }
}

// ---------------------------------------------------------------- Snake

export interface Snake {
  size: number
  /** Head first. Each square is row * size + column. */
  body: number[]
  dir: Dir
  /** The direction asked for, applied on the next step (so two quick presses cannot reverse). */
  next: Dir
  food: number
  score: number
  over: boolean
}

const STEP: Record<Dir, [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }
const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }

function placeFood(size: number, body: number[], rand: Rand): number {
  const free = Array.from({ length: size * size }, (_, i) => i).filter((i) => !body.includes(i))
  return free.length ? pick(free, rand) : -1
}

export function newSnake(size = 15, rand: Rand = Math.random): Snake {
  const mid = Math.floor(size / 2) * size + Math.floor(size / 2)
  const body = [mid, mid - 1, mid - 2]
  return { size, body, dir: 'right', next: 'right', food: placeFood(size, body, rand), score: 0, over: false }
}

export function turnSnake(s: Snake, dir: Dir): Snake {
  return dir === OPPOSITE[s.dir] ? s : { ...s, next: dir }
}

export function stepSnake(s: Snake, rand: Rand = Math.random): Snake {
  if (s.over) return s
  const dir = s.next
  const head = s.body[0]!
  const r = Math.floor(head / s.size) + STEP[dir][0]
  const c = (head % s.size) + STEP[dir][1]
  if (r < 0 || c < 0 || r >= s.size || c >= s.size) return { ...s, dir, over: true }
  const to = r * s.size + c
  const eats = to === s.food
  const rest = eats ? s.body : s.body.slice(0, -1)
  if (rest.includes(to)) return { ...s, dir, over: true }
  const body = [to, ...rest]
  if (!eats) return { ...s, body, dir }
  const food = placeFood(s.size, body, rand)
  return { ...s, body, dir, food, score: s.score + 1, over: food < 0 }
}

// ---------------------------------------------------------------- Sudoku

/** 81 numbers, row by row; 0 is an empty square. */
export type Grid = number[]

const peers: number[][] = Array.from({ length: 81 }, (_, i) => {
  const r = Math.floor(i / 9)
  const c = i % 9
  const br = r - (r % 3)
  const bc = c - (c % 3)
  const set = new Set<number>()
  for (let k = 0; k < 9; k++) {
    set.add(r * 9 + k)
    set.add(k * 9 + c)
    set.add((br + Math.floor(k / 3)) * 9 + bc + (k % 3))
  }
  set.delete(i)
  return [...set]
})

export const sudokuPeers = (i: number) => peers[i]!

function candidates(g: Grid, i: number): number[] {
  const used = new Set(peers[i]!.map((p) => g[p]))
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !used.has(n))
}

/** Count solutions, stopping at `limit` (2 is enough to know a puzzle is not unique). */
export function countSolutions(g: Grid, limit = 2): number {
  const grid = [...g]
  let found = 0
  const solve = (): boolean => {
    let best = -1
    let bestC: number[] = []
    for (let i = 0; i < 81; i++) {
      if (grid[i]) continue
      const c = candidates(grid, i)
      if (!c.length) return false
      if (best < 0 || c.length < bestC.length) {
        best = i
        bestC = c
        if (c.length === 1) break
      }
    }
    if (best < 0) return ++found >= limit
    for (const n of bestC) {
      grid[best] = n
      if (solve()) return true
    }
    grid[best] = 0
    return false
  }
  solve()
  return found
}

function fullGrid(rand: Rand): Grid {
  const g: Grid = Array(81).fill(0)
  const fill = (i: number): boolean => {
    if (i === 81) return true
    for (const n of shuffle(candidates(g, i), rand)) {
      g[i] = n
      if (fill(i + 1)) return true
    }
    g[i] = 0
    return false
  }
  fill(0)
  return g
}

export const SUDOKU_CLUES = { easy: 40, medium: 32 } as const
export type SudokuLevel = keyof typeof SUDOKU_CLUES

/** A puzzle with exactly one answer, and that answer. */
export function newSudoku(level: SudokuLevel, rand: Rand = Math.random): { puzzle: Grid; solution: Grid } {
  const solution = fullGrid(rand)
  const puzzle = [...solution]
  let clues = 81
  for (const i of shuffle(Array.from({ length: 81 }, (_, k) => k), rand)) {
    if (clues <= SUDOKU_CLUES[level]) break
    const keep = puzzle[i]!
    puzzle[i] = 0
    if (countSolutions(puzzle) !== 1) puzzle[i] = keep
    else clues--
  }
  return { puzzle, solution }
}

/** Squares whose number clashes with another in its row, column or box. */
export function sudokuClashes(g: Grid): Set<number> {
  const out = new Set<number>()
  g.forEach((v, i) => v && peers[i]!.some((p) => g[p] === v) && out.add(i))
  return out
}

// ---------------------------------------------------------------- Minesweeper

export interface Mines {
  rows: number
  cols: number
  mines: number
  /** Set on the first reveal, so the first square is never a mine. */
  mine: boolean[] | null
  open: boolean[]
  flag: boolean[]
  lost: boolean
  won: boolean
}

export function newMines(rows = 9, cols = 9, mines = 10): Mines {
  const n = rows * cols
  return { rows, cols, mines, mine: null, open: Array(n).fill(false), flag: Array(n).fill(false), lost: false, won: false }
}

export function around(m: Pick<Mines, 'rows' | 'cols'>, i: number): number[] {
  const r = Math.floor(i / m.cols)
  const c = i % m.cols
  const out: number[] = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr
      const cc = c + dc
      if ((dr || dc) && rr >= 0 && cc >= 0 && rr < m.rows && cc < m.cols) out.push(rr * m.cols + cc)
    }
  return out
}

export const minesAround = (m: Mines, i: number) => (m.mine ? around(m, i).filter((j) => m.mine![j]).length : 0)

export function revealMine(m: Mines, i: number, rand: Rand = Math.random): Mines {
  if (m.lost || m.won || m.open[i] || m.flag[i]) return m
  let mine = m.mine
  if (!mine) {
    // Keep the first square and its neighbours clear, so the game starts with an opening.
    const safe = new Set([i, ...around(m, i)])
    const spots = shuffle(
      Array.from({ length: m.rows * m.cols }, (_, k) => k).filter((k) => !safe.has(k)),
      rand,
    ).slice(0, m.mines)
    mine = Array(m.rows * m.cols).fill(false)
    for (const k of spots) mine[k] = true
  }
  const next: Mines = { ...m, mine, open: [...m.open] }
  if (mine[i]) {
    next.open = next.open.map((o, k) => o || mine![k]!)
    return { ...next, lost: true }
  }
  const stack = [i]
  while (stack.length) {
    const k = stack.pop()!
    if (next.open[k] || next.flag[k]) continue
    next.open[k] = true
    if (minesAround(next, k) === 0) stack.push(...around(next, k))
  }
  const won = next.open.every((o, k) => o || mine![k])
  return { ...next, won }
}

export function toggleFlag(m: Mines, i: number): Mines {
  if (m.lost || m.won || m.open[i]) return m
  const flag = [...m.flag]
  flag[i] = !flag[i]
  return { ...m, flag }
}

// ---------------------------------------------------------------- Memory Match

export interface Memory {
  cards: { face: string; matched: boolean }[]
  /** Up to two cards turned over and not yet matched. */
  up: number[]
  moves: number
}

export const MEMORY_FACES = ['📚', '✏️', '🧮', '🔬', '🎨', '🌍', '💡', '🎵', '⚽', '🧩', '🚀', '🌱']

export function newMemory(pairs = 8, rand: Rand = Math.random): Memory {
  const faces = shuffle(MEMORY_FACES, rand).slice(0, pairs)
  return { cards: shuffle([...faces, ...faces], rand).map((face) => ({ face, matched: false })), up: [], moves: 0 }
}

/** Turn a card over. A third turn first hides the two that did not match. */
export function flipMemory(g: Memory, i: number): Memory {
  const card = g.cards[i]
  if (!card || card.matched || g.up.includes(i)) return g
  const up = g.up.length >= 2 ? [i] : [...g.up, i]
  if (up.length < 2) return { ...g, up }
  const [a, b] = up as [number, number]
  const moves = g.moves + 1
  if (g.cards[a]!.face !== g.cards[b]!.face) return { ...g, up, moves }
  return { cards: g.cards.map((c, k) => (k === a || k === b ? { ...c, matched: true } : c)), up: [], moves }
}

export const memoryDone = (g: Memory) => g.cards.every((c) => c.matched)

// ---------------------------------------------------------------- Word Guess

export type Mark = 'right' | 'present' | 'absent'

/** Mark each letter of a guess: right place, in the word elsewhere, or not in the word. Repeated letters count only as often as they appear. */
export function markGuess(guess: string, answer: string): Mark[] {
  const g = guess.toLowerCase().split('')
  const a = answer.toLowerCase().split('')
  const marks: Mark[] = g.map((ch, i) => (ch === a[i] ? 'right' : 'absent'))
  const left = new Map<string, number>()
  a.forEach((ch, i) => marks[i] !== 'right' && left.set(ch, (left.get(ch) ?? 0) + 1))
  g.forEach((ch, i) => {
    if (marks[i] === 'right') return
    const n = left.get(ch) ?? 0
    if (n > 0) {
      marks[i] = 'present'
      left.set(ch, n - 1)
    }
  })
  return marks
}

/** The best thing known about each letter so far, for colouring the keyboard. */
export function letterStates(guesses: string[], answer: string): Record<string, Mark> {
  const rank: Record<Mark, number> = { absent: 0, present: 1, right: 2 }
  const out: Record<string, Mark> = {}
  for (const g of guesses)
    markGuess(g, answer).forEach((m, i) => {
      const ch = g[i]!.toLowerCase()
      if (!out[ch] || rank[m] > rank[out[ch]!]) out[ch] = m
    })
  return out
}

// ---------------------------------------------------------------- Tic-Tac-Toe

export type Cell = 'X' | 'O' | null
const WINS = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]

export function winner(b: Cell[]): { who: 'X' | 'O'; line: number[] } | 'draw' | null {
  for (const line of WINS) {
    const [x, y, z] = line as [number, number, number]
    if (b[x] && b[x] === b[y] && b[x] === b[z]) return { who: b[x]!, line }
  }
  return b.every(Boolean) ? 'draw' : null
}

function minimax(b: Cell[], turn: 'X' | 'O', me: 'X' | 'O', depth: number): number {
  const w = winner(b)
  if (w === 'draw') return 0
  if (w) return w.who === me ? 10 - depth : depth - 10
  const scores = b.flatMap((v, i) => {
    if (v) return []
    const next = [...b]
    next[i] = turn
    return [minimax(next, turn === 'X' ? 'O' : 'X', me, depth + 1)]
  })
  return turn === me ? Math.max(...scores) : Math.min(...scores)
}

export type TttLevel = 'easy' | 'hard'

/** The computer's move. Hard never loses; easy plays a random square half the time. */
export function computerMove(b: Cell[], me: 'X' | 'O', level: TttLevel, rand: Rand = Math.random): number {
  const free = b.flatMap((v, i) => (v ? [] : [i]))
  if (level === 'easy' && rand() < 0.5) return pick(free, rand)
  let best = free[0]!
  let bestScore = -Infinity
  for (const i of free) {
    const next = [...b]
    next[i] = me
    const s = minimax(next, me === 'X' ? 'O' : 'X', me, 1)
    if (s > bestScore) {
      bestScore = s
      best = i
    }
  }
  return best
}

// ---------------------------------------------------------------- Reaction time

export const REACTION_ROUNDS = 5
/** Waiting time before the screen turns green, so it cannot be guessed. */
export const reactionDelay = (rand: Rand = Math.random) => 1500 + Math.floor(rand() * 2500)
export const average = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0)

// ---------------------------------------------------------------- Lines (for showing a win)

/** The cells of the first line of `n` same non-empty values on a rows × cols board, or []. */
export function findLine(b: number[], rows: number, cols: number, n: number): number[] {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ]
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const p = b[r * cols + c]
      if (!p) continue
      for (const [dr, dc] of dirs) {
        const line = [r * cols + c]
        for (let k = 1; k < n; k++) {
          const rr = r + dr! * k
          const cc = c + dc! * k
          if (rr < 0 || cc < 0 || rr >= rows || cc >= cols || b[rr * cols + cc] !== p) break
          line.push(rr * cols + cc)
        }
        if (line.length === n) return line
      }
    }
  return []
}
