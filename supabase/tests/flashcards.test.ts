// @vitest-environment node
/** Spaced repetition: ratings are saved once, the newest review wins, and decks stay private. */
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
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- loosely shaped JSON in assertions
type Snapshot = Record<string, any>
const apply = async (uid: string | null, ops: unknown[]) => (await as<{ r: { applied: string[] } }>(uid, `select public.apply_flashcard_ops($1::jsonb) as r`, [JSON.stringify(ops)]))[0].r
const snapshot = async (uid: string) => (await as<{ p: Snapshot }>(uid, `select public.my_flashcards() as p`))[0].p

let n = 0
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`
const schedule = (due: string, interval: number) => ({ state: 'review', due, interval, ease: 2.5, reps: 1, lapses: 0, step: 0 })

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  const files = readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()
  // Old "known / still learning" marks exist before the spaced-repetition migration runs.
  const before = files.filter((f) => f < '20261201190000')
  for (const f of before) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[SAM, 'Sam'], [ALEX, 'Alex']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [uid, `${name}@example.com`])
  await db.query(`insert into public.flashcard_progress (user_id, unit_id, card_key, status) values ($1, 'eco100', 'eco100.w1.known-card', 'known'), ($1, 'eco100', 'eco100.w1.learning-card', 'learning')`, [SAM])
  for (const f of files.filter((f) => !before.includes(f))) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
}, 60_000)

describe('flashcard reviews', () => {
  it('gives old marks a starting schedule and keeps the old marks', async () => {
    const p = await snapshot(SAM)
    expect(p.schedules['eco100.w1.known-card']).toMatchObject({ state: 'review', interval: 3 })
    expect(p.schedules['eco100.w1.known-card'].due).toBeGreaterThan(Date.now() + 2 * 86_400_000)
    expect(p.schedules['eco100.w1.learning-card'].state).toBe('learning')
    const old = await as<{ n: number }>(SAM, `select count(*)::int as n from public.flashcard_progress`)
    expect(old[0].n).toBe(2)
  })

  it('saves a rating once, even when it is sent twice', async () => {
    const op = { id: id(), type: 'review', key: 'eco100.w1.term-a', unit: 'eco100', rating: 'good', at: '2026-12-01T01:00:00Z', day: '2026-12-01', s: schedule('2026-12-02T00:00:00Z', 1) }
    await apply(SAM, [op])
    await apply(SAM, [op])
    const p = await snapshot(SAM)
    expect(p.reviews.filter((r: Snapshot) => r.key === 'eco100.w1.term-a')).toHaveLength(1)
    expect(p.schedules['eco100.w1.term-a']).toMatchObject({ interval: 1, state: 'review' })
  })

  it('the newest review decides the schedule, even if an older one arrives later', async () => {
    const key = 'eco100.w1.term-b'
    await apply(SAM, [{ id: id(), type: 'review', key, unit: 'eco100', rating: 'easy', at: '2026-12-01T05:00:00Z', day: '2026-12-01', s: schedule('2026-12-05T00:00:00Z', 4) }])
    await apply(SAM, [{ id: id(), type: 'review', key, unit: 'eco100', rating: 'again', at: '2026-12-01T03:00:00Z', day: '2026-12-01', s: { ...schedule('2026-12-01T03:10:00Z', 0), state: 'learning' } }])
    const p = await snapshot(SAM)
    expect(p.schedules[key]).toMatchObject({ interval: 4, state: 'review' })
    expect(p.reviews.filter((r: Snapshot) => r.key === key)).toHaveLength(2)
  })

  it('refuses a review day far from the review time, and unknown actions', async () => {
    await expect(apply(SAM, [{ id: id(), type: 'review', key: 'k', rating: 'good', at: '2026-12-01T01:00:00Z', day: '2026-11-20', s: schedule('2026-12-02T00:00:00Z', 1) }])).rejects.toThrow(/check constraint/)
    await expect(apply(SAM, [{ id: id(), type: 'make_admin' }])).rejects.toThrow(/Unknown flashcard action/)
    await expect(apply(null, [])).rejects.toThrow(/permission denied|Sign in/)
  })

  it('students make, edit and delete their own decks and cards', async () => {
    const deck = id()
    const card = id()
    await apply(SAM, [
      { id: id(), type: 'deck', key: deck, name: 'Exam terms', unit: 'eco100' },
      { id: id(), type: 'pcard', key: card, deck, front: 'What is opportunity cost?', back: 'The next best alternative given up.' },
      { id: id(), type: 'pcard', key: card, deck, front: 'Opportunity cost?', back: 'The next best alternative given up.' },
      { id: id(), type: 'review', key: `p.${card}`, rating: 'good', at: '2026-12-01T06:00:00Z', day: '2026-12-01', s: schedule('2026-12-02T00:00:00Z', 1) },
    ])
    let p = await snapshot(SAM)
    expect(p.decks[deck]).toMatchObject({ name: 'Exam terms', unit: 'eco100' })
    expect(p.pcards[card]).toMatchObject({ deck, front: 'Opportunity cost?' })
    expect(p.schedules[`p.${card}`]).toBeTruthy()

    await apply(SAM, [{ id: id(), type: 'deck', key: deck, deleted: true }])
    p = await snapshot(SAM)
    expect(p.decks).toEqual({})
    expect(p.pcards).toEqual({})
    expect(p.schedules[`p.${card}`]).toBeUndefined()
  })

  it("one student cannot see or add to another student's decks or schedules", async () => {
    const deck = id()
    await apply(SAM, [{ id: id(), type: 'deck', key: deck, name: 'Private', unit: null }])
    const p = await snapshot(ALEX)
    expect(p).toEqual({ schedules: {}, reviews: [], decks: {}, pcards: {} })
    await expect(apply(ALEX, [{ id: id(), type: 'pcard', key: id(), deck, front: 'x', back: 'y' }])).rejects.toThrow(/row-level security|violates/)
    // Renaming someone else's deck with its id is refused too.
    await expect(apply(ALEX, [{ id: id(), type: 'deck', key: deck, name: 'Mine now', unit: null }])).rejects.toThrow(/row-level security|violates|duplicate/)
    expect((await snapshot(SAM)).decks[deck].name).toBe('Private')
    expect(await as(ALEX, `select * from public.card_reviews`)).toEqual([])
  })
})
