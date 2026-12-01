// @vitest-environment node
/** Assessments and study plans: newest edit wins, tasks point only at the student's own assessments, and plans stay private. */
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
const apply = async (uid: string | null, ops: unknown[]) => (await as<{ r: { applied: string[] } }>(uid, `select public.apply_planner_ops($1::jsonb) as r`, [JSON.stringify(ops)]))[0].r
const snapshot = async (uid: string) => (await as<{ p: Snapshot }>(uid, `select public.my_planner() as p`))[0].p

let n = 0
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`
const today = new Date().toISOString().slice(0, 10)
const assessment = (key: string, extra: Record<string, unknown> = {}) => ({
  id: id(),
  type: 'assessment',
  key,
  at: '2026-12-01T10:00:00Z',
  unit: 'eco100',
  quiz: 'eco100.q1',
  title: 'Quiz 1',
  kind: 'quiz',
  due: '2026-12-20T09:00:00Z',
  weeks: [1, 2],
  weight: 10,
  notes: '',
  completed: false,
  ...extra,
})
const task = (key: string, extra: Record<string, unknown> = {}) => ({
  id: id(),
  type: 'plan_item',
  key,
  at: '2026-12-01T10:00:00Z',
  day: today,
  unit: 'eco100',
  kind: 'lesson',
  target: 'eco100.w1.what',
  title: 'Read: What is economics?',
  minutes: 25,
  status: 'todo',
  source: 'auto',
  ...extra,
})

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[SAM, 'Sam'], [ALEX, 'Alex']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [uid, `${name}@example.com`])
}, 60_000)

describe('assessments and study plan', () => {
  it('saves an assessment and its tasks once, even when sent twice', async () => {
    const a = id()
    const t = id()
    const ops = [assessment(a), task(t, { assessment: a })]
    await apply(SAM, ops)
    await apply(SAM, ops)
    const p = await snapshot(SAM)
    expect(p.assessments[a]).toMatchObject({ unit: 'eco100', quiz: 'eco100.q1', title: 'Quiz 1', kind: 'quiz', weeks: [1, 2], completed: false })
    expect(p.assessments[a].due).toBe(Date.parse('2026-12-20T09:00:00Z'))
    expect(p.plan[t]).toMatchObject({ day: today, assessment: a, kind: 'lesson', minutes: 25, status: 'todo', source: 'auto' })
  })

  it('keeps the newest edit, and ticking a task off is saved', async () => {
    const t = id()
    await apply(SAM, [task(t)])
    await apply(SAM, [task(t, { at: '2026-12-01T12:00:00Z', status: 'done' })])
    await apply(SAM, [task(t, { at: '2026-12-01T11:00:00Z', status: 'skipped' })])
    expect((await snapshot(SAM)).plan[t].status).toBe('done')
  })

  it('deleting an assessment keeps its tasks but unlinks them', async () => {
    const a = id()
    const t = id()
    await apply(SAM, [assessment(a), task(t, { assessment: a })])
    await apply(SAM, [{ id: id(), type: 'assessment', key: a, deleted: true }])
    const p = await snapshot(SAM)
    expect(p.assessments[a]).toBeUndefined()
    expect(p.plan[t].assessment).toBeNull()
  })

  it('refuses bad values and unknown actions', async () => {
    await expect(apply(SAM, [assessment(id(), { kind: 'party' })])).rejects.toThrow(/check constraint/)
    await expect(apply(SAM, [assessment(id(), { weeks: [0] })])).rejects.toThrow(/check constraint/)
    await expect(apply(SAM, [task(id(), { minutes: 2 })])).rejects.toThrow(/check constraint/)
    await expect(apply(SAM, [task(id(), { status: 'maybe' })])).rejects.toThrow(/check constraint/)
    await expect(apply(SAM, [{ id: id(), type: 'grades', key: id() }])).rejects.toThrow(/Unknown planner action/)
    await expect(apply(null, [])).rejects.toThrow(/permission denied|Sign in/)
  })

  it("one student cannot see, change or link to another student's assessments", async () => {
    const a = id()
    await apply(SAM, [assessment(a, { title: 'Private exam' })])
    expect(await snapshot(ALEX)).toEqual({ assessments: {}, plan: {} })
    await expect(apply(ALEX, [assessment(a, { title: 'Mine now' })])).rejects.toThrow(/row-level security|violates|duplicate/)
    await expect(apply(ALEX, [task(id(), { assessment: a })])).rejects.toThrow(/row-level security|violates/)
    await apply(ALEX, [{ id: id(), type: 'assessment', key: a, deleted: true }])
    expect((await snapshot(SAM)).assessments[a].title).toBe('Private exam')
    expect(await as(ALEX, `select * from public.plan_items`)).toEqual([])
  })
})
