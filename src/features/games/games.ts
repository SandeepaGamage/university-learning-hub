import { useEffect, useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '@/features/auth/auth'

/** The Break Room games and how each one is scored. */
export type GameId = '2048' | 'snake' | 'sudoku-easy' | 'sudoku-medium' | 'minesweeper' | 'memory' | 'word' | 'reaction' | 'ttt'

export interface GameInfo {
  /** Which way is better: a high score, a low time or count, or (for Tic-Tac-Toe) total wins. */
  better: 'high' | 'low' | 'wins'
  /** The same limits the database checks, so a broken result is never saved. */
  min: number
  max: number
  label: string
  format: (n: number) => string
}

const seconds = (ms: number) => {
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`
}

export const GAME_INFO: Record<GameId, GameInfo> = {
  '2048': { better: 'high', min: 0, max: 10_000_000, label: 'Best score', format: (n) => n.toLocaleString() },
  snake: { better: 'high', min: 0, max: 1000, label: 'Longest', format: (n) => `${n} food` },
  'sudoku-easy': { better: 'low', min: 30_000, max: 86_400_000, label: 'Fastest (easy)', format: seconds },
  'sudoku-medium': { better: 'low', min: 30_000, max: 86_400_000, label: 'Fastest (medium)', format: seconds },
  minesweeper: { better: 'low', min: 1000, max: 86_400_000, label: 'Fastest', format: seconds },
  memory: { better: 'low', min: 8, max: 1000, label: 'Fewest moves', format: (n) => `${n} moves` },
  word: { better: 'low', min: 1, max: 6, label: 'Fewest guesses', format: (n) => `${n} of 6` },
  reaction: { better: 'low', min: 100, max: 2000, label: 'Fastest average', format: (n) => `${n} ms` },
  ttt: { better: 'wins', min: 0, max: 1, label: 'Wins', format: (n) => `${n}` },
}

export interface Best {
  best: number
  plays: number
  /** Sum of all scores (for Tic-Tac-Toe, the number of wins). */
  total: number
  at: number
}
interface Result {
  game: GameId
  score: number
  at: number
}
interface Stored {
  v: 1
  bests: Partial<Record<GameId, Best>>
  /** Results not yet saved to the account. */
  pending: Result[]
}

const KEY = 'ulh-games-v1'
const empty = (): Stored => ({ v: 1, bests: {}, pending: [] })

function load(): Stored {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (x?.v === 1 && x.bests && Array.isArray(x.pending)) return x
  } catch {
    /* blocked or corrupted: start empty */
  }
  return empty()
}

let stored = load()
const listeners = new Set<() => void>()
function commit(next: Stored) {
  stored = next
  try {
    localStorage.setItem(KEY, JSON.stringify(stored))
  } catch {
    /* storage blocked: keep in memory */
  }
  listeners.forEach((l) => l())
}

export const isBetter = (game: GameId, score: number, best: number | undefined) => best === undefined || (GAME_INFO[game].better === 'low' ? score < best : score > best)
export const validScore = (game: GameId, score: number) => Number.isInteger(score) && score >= GAME_INFO[game].min && score <= GAME_INFO[game].max

/** Add one finished game to a set of bests. */
export function addResult(bests: Stored['bests'], r: Result): Stored['bests'] {
  const old = bests[r.game]
  const best = old && !isBetter(r.game, r.score, old.best) ? old.best : r.score
  return { ...bests, [r.game]: { best, plays: (old?.plays ?? 0) + 1, total: (old?.total ?? 0) + r.score, at: r.at } }
}

/** Combine this device's bests with the account's: the better best, and the larger counts. */
export function mergeBests(local: Stored['bests'], server: Stored['bests']): Stored['bests'] {
  const out = { ...local }
  for (const [g, s] of Object.entries(server) as [GameId, Best][]) {
    const l = out[g]
    out[g] = !l
      ? s
      : {
          best: isBetter(g, s.best, l.best) ? s.best : l.best,
          plays: Math.max(l.plays, s.plays),
          total: Math.max(l.total, s.total),
          at: Math.max(l.at, s.at),
        }
  }
  return out
}

export const games = {
  get: () => stored,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  /** Save a finished game. Returns true when it is a new personal best. */
  record(game: GameId, score: number, at = Date.now()): boolean {
    if (!validScore(game, score)) return false
    const isNew = GAME_INFO[game].better !== 'wins' && isBetter(game, score, stored.bests[game]?.best)
    const r = { game, score, at }
    commit({ v: 1, bests: addResult(stored.bests, r), pending: [...stored.pending, r].slice(-200) })
    void flush()
    return isNew
  },
  /** For tests and signing out. */
  reset() {
    commit(empty())
  },
}

let client: SupabaseClient | null = null
let flushing = false
type Row = { game: GameId; best: number; plays: number; total: number; updated_at: string }
const fromRows = (rows: Row[]): Stored['bests'] => Object.fromEntries(rows.map((r) => [r.game, { best: Number(r.best), plays: r.plays, total: Number(r.total), at: Date.parse(r.updated_at) }]))

/** Send results waiting on this device, then take the account's bests. Quietly waits when offline. */
export async function flush() {
  if (!client || flushing) return
  flushing = true
  try {
    const sending = stored.pending.slice(0, 50)
    if (sending.length) {
      const { error } = await client.rpc('record_game_results', { p_results: sending.map((r) => ({ game: r.game, score: r.score, at: new Date(r.at).toISOString() })) })
      if (error && !/PGRST202|42883|Could not find the function/i.test(`${error.code} ${error.message}`)) return
      if (!error) commit({ ...stored, pending: stored.pending.slice(sending.length) })
    }
    const { data, error } = await client.rpc('my_game_bests')
    if (!error && Array.isArray(data)) commit({ ...stored, bests: mergeBests(stored.bests, fromRows(data as Row[])) })
  } catch {
    /* offline: try again next time */
  } finally {
    flushing = false
  }
}

export function useGames() {
  return useSyncExternalStore(games.subscribe, games.get, games.get)
}

/** Keep bests in step with the account while signed in. */
export function useGameSync() {
  const { client: c, session } = useAuth()
  useEffect(() => {
    client = c && session ? c : null
    if (client) void flush()
    return () => {
      client = null
    }
  }, [c, session])
}
