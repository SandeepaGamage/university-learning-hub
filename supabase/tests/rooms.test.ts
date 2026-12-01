// @vitest-environment node
/** Private game rooms: only the two players see a room, and every move is checked by the database. */
import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const dir = join(__dirname, '..')
const SAM = '00000000-0000-4000-8000-00000000000b'
const ALEX = '00000000-0000-4000-8000-00000000000c'
const JO = '00000000-0000-4000-8000-00000000000d'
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
type Room = { id: string; code: string; state: { b: number[] }; turn: number; status: string; winner: number | null; moves: number; me: number; host_name: string; guest_name: string; host_wins: number; guest_wins: number }
const call = async (uid: string, sql: string, params: unknown[] = []) => (await as<{ r: Room }>(uid, `select ${sql} as r`, params))[0].r
const create = (uid: string, game = 'ttt') => call(uid, `public.create_game_room($1)`, [game])
const join_ = (uid: string, code: string) => call(uid, `public.join_game_room($1)`, [code])
const move = (uid: string, room: Room, m: number) => call(uid, `public.play_room_move($1, $2, $3)`, [room.id, m, room.moves])

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[SAM, 'Sam'], [ALEX, 'Alex'], [JO, 'Jo']]) await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [uid, `${name}@example.com`, JSON.stringify({ display_name: name })])
}, 60_000)

describe('game rooms', () => {
  it('a friend joins by code and a full room turns others away', async () => {
    const room = await create(SAM)
    expect(room.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    expect(room).toMatchObject({ status: 'waiting', me: 1, host_name: 'Sam' })
    const joined = await join_(ALEX, room.code.toLowerCase())
    expect(joined).toMatchObject({ status: 'playing', me: 2, host_name: 'Sam', guest_name: 'Alex' })
    await expect(join_(JO, room.code)).rejects.toThrow(/already full/)
    await expect(join_(JO, 'ZZZZZZ')).rejects.toThrow(/No room has that code/)
    // Only the players can see it.
    expect(await as(JO, `select id from public.game_rooms`)).toEqual([])
    expect(await as(JO, `select public.get_game_room($1) as r`, [room.code])).toEqual([{ r: null }])
    expect(await as(SAM, `select id from public.game_rooms`)).toHaveLength(1)
  })

  it('Tic-Tac-Toe: turns, legal moves, a win, and a rematch with the other player starting', async () => {
    let r = await create(SAM)
    r = await join_(ALEX, r.code)
    await expect(move(ALEX, r, 0)).rejects.toThrow(/not your turn/)
    r = await move(SAM, r, 4)
    await expect(move(ALEX, r, 4)).rejects.toThrow(/taken/)
    await expect(call(ALEX, `public.play_room_move($1, 0, 0)`, [r.id])).rejects.toThrow(/board changed/)
    await expect(move(JO, r, 0)).rejects.toThrow(/not found/)
    for (const [who, m] of [[ALEX, 0], [SAM, 3], [ALEX, 1], [SAM, 5]] as const) r = await move(who, r, m)
    expect(r).toMatchObject({ status: 'finished', winner: 1, host_wins: 1 })
    expect(r.state.b).toEqual([2, 2, 0, 1, 1, 1, 0, 0, 0])
    await expect(move(ALEX, r, 8)).rejects.toThrow(/not being played/)
    r = await call(ALEX, `public.rematch_game_room($1)`, [r.id])
    expect(r).toMatchObject({ status: 'playing', turn: 2, moves: 0, host_wins: 1 })
    expect(r.state.b.every((v) => v === 0)).toBe(true)
  })

  it('Connect Four: counters drop to the bottom and four in a row wins', async () => {
    let r = await create(SAM, 'connect4')
    r = await join_(ALEX, r.code)
    for (const [who, col] of [[SAM, 3], [ALEX, 3], [SAM, 2], [ALEX, 2], [SAM, 1], [ALEX, 1]] as const) r = await move(who, r, col)
    expect(r.state.b[38]).toBe(1)
    expect(r.state.b[31]).toBe(2)
    r = await move(SAM, r, 0)
    expect(r).toMatchObject({ status: 'finished', winner: 1 })
    // A full column is refused.
    let c = await join_(ALEX, (await create(SAM, 'connect4')).code)
    for (let i = 0; i < 6; i++) c = await move(i % 2 ? ALEX : SAM, c, 6)
    await expect(move(SAM, c, 6)).rejects.toThrow(/full/)
    await expect(move(SAM, c, 9)).rejects.toThrow(/full/)
  })

  it('cannot be changed directly, needs sign-in, and limits open rooms', async () => {
    const r = await create(JO)
    await expect(as(JO, `update public.game_rooms set winner = 1, status = 'finished' where id = $1`, [r.id])).rejects.toThrow(/permission denied/)
    await expect(as(null, `select public.create_game_room('ttt')`)).rejects.toThrow(/permission denied/)
    await expect(create(JO, 'chess')).rejects.toThrow(/Unknown game/)
    for (let i = 0; i < 4; i++) await create(JO)
    await expect(create(JO)).rejects.toThrow(/5 open rooms/)
    // Leaving a waiting room closes it.
    await as(JO, `select public.leave_game_room($1)`, [r.id])
    expect(await as(JO, `select id from public.game_rooms where id = $1`, [r.id])).toEqual([])
    await create(JO)
    const mine = await as<{ r: Room[] }>(JO, `select public.my_game_rooms() as r`)
    expect(mine[0].r).toHaveLength(5)
  })
})
