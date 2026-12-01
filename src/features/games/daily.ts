import { seeded, shuffle, type Rand } from './logic'
import { WORDS } from './words'
import { RIDDLES } from './riddles'

/**
 * Daily challenges. Each day's puzzles come from the date alone, so everyone gets the same ones
 * on the same day, and nothing needs a server.
 */
export const DAILY_KINDS = ['word', 'number', 'logic', 'memory', 'riddle'] as const
export type DailyKind = (typeof DAILY_KINDS)[number]

export const DAILY_INFO: Record<DailyKind, { title: string; emoji: string; blurb: string }> = {
  word: { title: 'Daily word', emoji: '🔤', blurb: "Find today's five-letter word in six guesses." },
  number: { title: 'Number pattern', emoji: '🔢', blurb: 'Work out the rule and find the next number.' },
  logic: { title: 'Mini Sudoku', emoji: '🧠', blurb: 'A 4×4 grid: 1 to 4 once in each row, column and box.' },
  memory: { title: 'Memory digits', emoji: '👀', blurb: 'Remember a row of digits, then type them back.' },
  riddle: { title: 'Riddle', emoji: '❓', blurb: 'A short riddle to think about.' },
}

/** A whole number from a string, the same on every device (FNV-1a). */
export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
export const dailyRand = (day: string, kind: DailyKind): Rand => seeded(hash(`ulh-daily:${day}:${kind}`))

export function dailyWord(day: string): string {
  return WORDS[Math.floor(dailyRand(day, 'word')() * WORDS.length)]!
}

// ---------------------------------------------------------------- Number pattern

export interface NumberPuzzle {
  shown: number[]
  answer: number
  /** How the pattern works, shown after answering. */
  rule: string
}

export function numberPuzzle(day: string): NumberPuzzle {
  const r = dailyRand(day, 'number')
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))
  const kinds = [
    () => {
      const a = int(2, 30)
      const d = int(3, 12)
      const xs = Array.from({ length: 6 }, (_, i) => a + i * d)
      return { xs, rule: `Add ${d} each time.` }
    },
    () => {
      const a = int(2, 5)
      const m = int(2, 3)
      const xs = Array.from({ length: 6 }, (_, i) => a * m ** i)
      return { xs, rule: `Multiply by ${m} each time.` }
    },
    () => {
      const s = int(1, 6)
      const xs = Array.from({ length: 6 }, (_, i) => (s + i) ** 2)
      return { xs, rule: `Square numbers: ${s}×${s}, ${s + 1}×${s + 1}, and so on.` }
    },
    () => {
      const a = int(1, 4)
      const b = int(2, 6)
      const xs = [a, b]
      while (xs.length < 7) xs.push(xs[xs.length - 1]! + xs[xs.length - 2]!)
      return { xs, rule: 'Each number is the two before it added together.' }
    },
    () => {
      const a = int(5, 20)
      const d = int(2, 5)
      const xs = Array.from({ length: 6 }, (_, i) => a + (i * (i + 1) * d) / 2)
      return { xs, rule: `The gap grows by ${d} each time (+${d}, +${2 * d}, +${3 * d}…).` }
    },
    () => {
      const a = int(10, 40)
      const up = int(5, 9)
      const down = int(1, 4)
      const xs = [a]
      while (xs.length < 7) xs.push(xs[xs.length - 1]! + (xs.length % 2 ? up : -down))
      return { xs, rule: `Add ${up}, then take away ${down}, and repeat.` }
    },
  ]
  const { xs, rule } = kinds[Math.floor(r() * kinds.length)]!()
  return { shown: xs.slice(0, -1), answer: xs[xs.length - 1]!, rule }
}

// ---------------------------------------------------------------- Mini Sudoku (4×4)

const box4 = (i: number) => Math.floor(Math.floor(i / 4) / 2) * 2 + Math.floor((i % 4) / 2)
export function peers4(i: number): number[] {
  const out: number[] = []
  for (let j = 0; j < 16; j++) if (j !== i && (Math.floor(j / 4) === Math.floor(i / 4) || j % 4 === i % 4 || box4(j) === box4(i))) out.push(j)
  return out
}

function solutions4(g: number[], limit = 2): number {
  const i = g.indexOf(0)
  if (i < 0) return 1
  let n = 0
  for (let v = 1; v <= 4 && n < limit; v++) {
    if (peers4(i).some((p) => g[p] === v)) continue
    g[i] = v
    n += solutions4(g, limit - n)
    g[i] = 0
  }
  return n
}

export function miniSudoku(day: string): { puzzle: number[]; solution: number[] } {
  const r = dailyRand(day, 'logic')
  const g = Array(16).fill(0)
  const fill = (i: number): boolean => {
    if (i === 16) return true
    for (const v of shuffle([1, 2, 3, 4], r)) {
      if (peers4(i).some((p) => g[p] === v)) continue
      g[i] = v
      if (fill(i + 1)) return true
    }
    g[i] = 0
    return false
  }
  fill(0)
  const solution = [...g]
  const puzzle = [...g]
  for (const i of shuffle(Array.from({ length: 16 }, (_, k) => k), r)) {
    const keep = puzzle[i]
    puzzle[i] = 0
    if (solutions4([...puzzle]) !== 1) puzzle[i] = keep
  }
  return { puzzle, solution }
}

// ---------------------------------------------------------------- Memory digits

export const MEMORY_SHOW_MS = 5000
export function memoryDigits(day: string): string {
  const r = dailyRand(day, 'memory')
  return Array.from({ length: 8 }, () => Math.floor(r() * 10)).join('')
}

// ---------------------------------------------------------------- Riddle

export function dailyRiddle(day: string) {
  // Days in order walk through the list, so a riddle does not come back for a long while.
  const n = Math.floor(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 86_400_000)
  return RIDDLES[((n % RIDDLES.length) + RIDDLES.length) % RIDDLES.length]!
}

/** Forgiving answer check: case, spaces, "a"/"an"/"the" and a final "s" do not matter. */
export function riddleMatches(guess: string, answers: string[]): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, '')
      .replace(/\b(a|an|the|your|my)\b/g, '')
      .replace(/\s+/g, '')
      .replace(/s$/, '')
  const g = norm(guess)
  return !!g && answers.some((a) => norm(a) === g)
}
