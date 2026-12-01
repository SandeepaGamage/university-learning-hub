// @vitest-environment node
/** Notes and highlights: saved once, the newest edit wins, and each student's notes stay private. */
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
const apply = async (uid: string | null, ops: unknown[]) => (await as<{ r: { applied: string[] } }>(uid, `select public.apply_note_ops($1::jsonb) as r`, [JSON.stringify(ops)]))[0].r
const snapshot = async (uid: string) => (await as<{ p: Snapshot }>(uid, `select public.my_notes() as p`))[0].p

let n = 0
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`
const highlight = (key: string, extra: Record<string, unknown> = {}) => ({
  id: id(),
  type: 'highlight',
  key,
  at: '2026-12-01T10:00:00Z',
  unit: 'eco100',
  lesson: 'eco100.w1.scarcity',
  version: 2,
  block: 3,
  pos: 120,
  quote: 'Scarcity means wants are greater than resources',
  prefix: 'In economics, ',
  suffix: '. This is why',
  color: 'yellow',
  note: '',
  ...extra,
})

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[SAM, 'Sam'], [ALEX, 'Alex']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [uid, `${name}@example.com`])
}, 60_000)

describe('notes and highlights', () => {
  it('saves a note with tags, and saves it once when sent twice', async () => {
    const key = id()
    const op = { id: id(), type: 'note', key, at: '2026-12-01T09:00:00Z', unit: 'eco100', lesson: 'eco100.w1.scarcity', title: 'Exam tip', body: 'Define scarcity first.', tags: ['exam', 'definitions'], pinned: true }
    await apply(SAM, [op])
    await apply(SAM, [op])
    const p = await snapshot(SAM)
    expect(Object.keys(p.notes)).toHaveLength(1)
    expect(p.notes[key]).toMatchObject({ unit: 'eco100', lesson: 'eco100.w1.scarcity', title: 'Exam tip', tags: ['exam', 'definitions'], pinned: true })
  })

  it('keeps the newest edit when an older one arrives later', async () => {
    const key = id()
    await apply(SAM, [{ id: id(), type: 'note', key, at: '2026-12-01T12:00:00Z', title: 'Newer', body: '', tags: [] }])
    await apply(SAM, [{ id: id(), type: 'note', key, at: '2026-12-01T11:00:00Z', title: 'Older', body: '', tags: [] }])
    expect((await snapshot(SAM)).notes[key].title).toBe('Newer')
  })

  it('saves a highlight, changes its colour and note, but never moves it', async () => {
    const key = id()
    await apply(SAM, [highlight(key)])
    await apply(SAM, [highlight(key, { at: '2026-12-01T10:05:00Z', color: 'green', note: 'Learn this', quote: 'something else', pos: 0 })])
    const h = (await snapshot(SAM)).highlights[key]
    expect(h).toMatchObject({ color: 'green', note: 'Learn this', quote: 'Scarcity means wants are greater than resources', pos: 120, version: 2, block: 3 })
  })

  it('deletes notes and highlights', async () => {
    const note = id()
    const hl = id()
    await apply(SAM, [{ id: id(), type: 'note', key: note, title: 'Temp', body: '', tags: [] }, highlight(hl)])
    await apply(SAM, [
      { id: id(), type: 'note', key: note, deleted: true },
      { id: id(), type: 'highlight', key: hl, deleted: true },
    ])
    const p = await snapshot(SAM)
    expect(p.notes[note]).toBeUndefined()
    expect(p.highlights[hl]).toBeUndefined()
  })

  it('refuses bad values and unknown actions', async () => {
    await expect(apply(SAM, [{ id: id(), type: 'note', key: id(), title: '   ', body: '', tags: [] }])).rejects.toThrow(/check constraint/)
    await expect(apply(SAM, [highlight(id(), { color: 'purple' })])).rejects.toThrow(/check constraint/)
    await expect(apply(SAM, [{ id: id(), type: 'note', key: id(), title: 'Too many tags', tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }])).rejects.toThrow(/check constraint/)
    await expect(apply(SAM, [{ id: id(), type: 'grade', key: id() }])).rejects.toThrow(/Unknown note action/)
    await expect(apply(null, [])).rejects.toThrow(/permission denied|Sign in/)
  })

  it("one student cannot see, change or delete another student's notes", async () => {
    const note = id()
    const hl = id()
    await apply(SAM, [{ id: id(), type: 'note', key: note, title: 'Private', body: 'Mine', tags: [] }, highlight(hl)])
    const p = await snapshot(ALEX)
    expect(p).toEqual({ notes: {}, highlights: {} })
    await expect(apply(ALEX, [{ id: id(), type: 'note', key: note, title: 'Mine now', body: '', tags: [] }])).rejects.toThrow(/row-level security|violates|duplicate/)
    await apply(ALEX, [{ id: id(), type: 'note', key: note, deleted: true }])
    await apply(ALEX, [{ id: id(), type: 'highlight', key: hl, deleted: true }])
    const sam = await snapshot(SAM)
    expect(sam.notes[note].title).toBe('Private')
    expect(sam.highlights[hl]).toBeTruthy()
    expect(await as(ALEX, `select * from public.notes`)).toEqual([])
    expect(await as(null, `select public.my_notes()`).catch((e: Error) => e.message)).toMatch(/permission denied/)
  })
})
