// @vitest-environment node
/** Saved links and collections: newest edit wins, only safe web addresses, references only, and private to each student. */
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
const apply = async (uid: string | null, ops: unknown[]) => (await as<{ r: { applied: string[] } }>(uid, `select public.apply_library_ops($1::jsonb) as r`, [JSON.stringify(ops)]))[0].r
const snapshot = async (uid: string) => (await as<{ p: Snapshot }>(uid, `select public.my_library() as p`))[0].p

let n = 0
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`
const link = (key: string, extra: Record<string, unknown> = {}) => ({ id: id(), type: 'link', key, at: '2026-12-01T10:00:00Z', unit: 'eco100', url: 'https://www.rba.gov.au/education/', title: 'RBA education', note: 'Good on inflation', tags: ['inflation'], ...extra })
const collection = (key: string, extra: Record<string, unknown> = {}) => ({ id: id(), type: 'collection', key, at: '2026-12-01T10:00:00Z', name: 'Quiz 1 revision', description: '', items: ['lesson:eco100.w1.scarcity', 'question:eco100.t1-w1'], ...extra })

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[SAM, 'Sam'], [ALEX, 'Alex']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [uid, `${name}@example.com`])
}, 60_000)

describe('library', () => {
  it('saves a link and a collection once, even when sent twice', async () => {
    const l = id()
    const c = id()
    const ops = [link(l), collection(c)]
    await apply(SAM, ops)
    await apply(SAM, ops)
    const p = await snapshot(SAM)
    expect(p.links[l]).toMatchObject({ unit: 'eco100', url: 'https://www.rba.gov.au/education/', title: 'RBA education', tags: ['inflation'] })
    expect(p.collections[c]).toMatchObject({ name: 'Quiz 1 revision', items: ['lesson:eco100.w1.scarcity', 'question:eco100.t1-w1'] })
  })

  it('the newest edit wins and deleting removes it', async () => {
    const c = id()
    await apply(SAM, [collection(c, { name: 'New', at: '2026-12-01T12:00:00Z' })])
    await apply(SAM, [collection(c, { name: 'Old', at: '2026-12-01T11:00:00Z' })])
    expect((await snapshot(SAM)).collections[c].name).toBe('New')
    await apply(SAM, [{ id: id(), type: 'collection', key: c, at: '2026-12-01T13:00:00Z', deleted: true }])
    expect((await snapshot(SAM)).collections[c]).toBeUndefined()
  })

  it('refuses unsafe links and anything in a collection that is not a reference', async () => {
    await expect(apply(SAM, [link(id(), { url: 'javascript:alert(1)' })])).rejects.toThrow()
    await expect(apply(SAM, [link(id(), { url: 'data:text/html,hi' })])).rejects.toThrow()
    await expect(apply(SAM, [collection(id(), { items: ['<script>'] })])).rejects.toThrow()
    await expect(apply(SAM, [collection(id(), { items: ['lesson:a b'] })])).rejects.toThrow()
    await expect(apply(SAM, [{ id: id(), type: 'note', key: id() }])).rejects.toThrow(/Unknown library action/)
  })

  it("keeps each student's library private", async () => {
    const l = id()
    await apply(SAM, [link(l)])
    await apply(ALEX, [link(l, { title: 'Hijack', at: '2026-12-02T00:00:00Z' })]).catch(() => null)
    expect((await snapshot(SAM)).links[l].title).toBe('RBA education')
    expect((await snapshot(ALEX)).links[l]).toBeUndefined()
    expect(await as(ALEX, `select * from public.saved_links where id = $1`, [l])).toEqual([])
    await expect(apply(null, [link(id())])).rejects.toThrow(/permission denied/)
    await expect(as(null, `select * from public.collections`)).rejects.toThrow(/permission denied/)
  })
})
