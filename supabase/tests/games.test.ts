// @vitest-environment node
/** Break Room personal bests: checked limits, the better score kept, private to each student. */
import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const dir = join(__dirname, '..')
const SAM = '00000000-0000-4000-8000-00000000000b'
const ALEX = '00000000-0000-4000-8000-00000000000c'
let db: PGlite

async function as<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}`)
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? ''])
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role')
  }
}
const send = async (uid: string, results: unknown[]) => (await as<{ n: number }>(uid, `select public.record_game_results($1::jsonb) as n`, [JSON.stringify(results)]))[0].n
const bests = async (uid: string) => Object.fromEntries((await as<{ game: string; best: string; plays: number; total: string }>(uid, `select game, best, plays, total from public.my_game_bests()`)).map((r) => [r.game, [Number(r.best), r.plays, Number(r.total)]]))

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[SAM, 'Sam'], [ALEX, 'Alex']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [uid, `${name}@example.com`])
}, 60_000)

describe('game bests', () => {
  it('keeps the higher score or the lower time, and counts plays', async () => {
    expect(await send(SAM, [{ game: '2048', score: 1200 }, { game: '2048', score: 800 }, { game: 'reaction', score: 320 }, { game: 'reaction', score: 280 }, { game: 'ttt', score: 1 }, { game: 'ttt', score: 0 }, { game: 'ttt', score: 1 }])).toBe(7)
    expect(await bests(SAM)).toEqual({ '2048': [1200, 2, 2000], reaction: [280, 2, 600], ttt: [1, 3, 2] })
  })

  it('skips impossible results and unknown games', async () => {
    expect(await send(SAM, [{ game: 'reaction', score: 5 }, { game: 'memory', score: 2 }, { game: 'word', score: 9 }, { game: 'chess', score: 1 }, { game: '2048', score: 'lots' }, { game: 'snake', score: 3.5 }, { game: 'snake', score: 1e30 }])).toBe(0)
    expect(await bests(SAM)).not.toHaveProperty('memory')
    await expect(send(SAM, Array(51).fill({ game: 'snake', score: 1 }))).rejects.toThrow(/at most 50/)
  })

  it('is private and cannot be written directly', async () => {
    expect(await bests(ALEX)).toEqual({})
    expect(await as(ALEX, `select * from public.game_bests`)).toEqual([])
    await expect(as(SAM, `insert into public.game_bests (user_id, game, best) values ($1, '2048', 999999)`, [SAM])).rejects.toThrow(/permission denied/)
    await expect(as(SAM, `update public.game_bests set best = 999999`)).rejects.toThrow(/permission denied/)
    await expect(as(null, `select public.record_game_results('[]'::jsonb)`)).rejects.toThrow(/permission denied/)
  })
})

describe('daily challenge results', () => {
  const today = new Date().toISOString().slice(0, 10)
  const saveDaily = async (uid: string, results: unknown[]) => (await as<{ n: number }>(uid, `select public.record_daily_results($1::jsonb) as n`, [JSON.stringify(results)]))[0].n

  it('saves today only, once per challenge, and only for the owner', async () => {
    expect(await saveDaily(SAM, [{ day: today, kind: 'word', solved: true, tries: 4 }, { day: today, kind: 'riddle', solved: false, tries: 3 }])).toBe(2)
    // The first outcome stands; old days, unknown kinds and odd values are skipped.
    expect(await saveDaily(SAM, [{ day: today, kind: 'word', solved: true, tries: 1 }, { day: '2020-01-01', kind: 'number', solved: true, tries: 1 }, { day: today, kind: 'chess', solved: true, tries: 1 }, { day: today, kind: 'logic', solved: 'yes', tries: 1 }, { day: today, kind: 'memory', solved: true, tries: 0 }])).toBe(0)
    const rows = await as<{ kind: string; solved: boolean; tries: number }>(SAM, `select kind, solved, tries from public.my_daily_results(current_date - 7)`)
    expect(rows).toEqual(expect.arrayContaining([{ kind: 'word', solved: true, tries: 4 }, { kind: 'riddle', solved: false, tries: 3 }]))
    expect(rows).toHaveLength(2)
    expect(await as(ALEX, `select * from public.daily_results`)).toEqual([])
    await expect(as(SAM, `insert into public.daily_results (user_id, day, kind, solved, tries) values ($1, current_date, 'number', true, 1)`, [SAM])).rejects.toThrow(/permission denied/)
  })
})

