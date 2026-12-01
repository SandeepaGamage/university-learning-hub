// @vitest-environment node
/** Progress sync: students save their own progress by content key, never anyone else's. */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

const dir = join(__dirname, '..')
let db: PGlite
const ADMIN = '00000000-0000-4000-8000-00000000000a'
const STUDENT = '00000000-0000-4000-8000-00000000000b'
const OTHER = '00000000-0000-4000-8000-00000000000c'

async function as<T = Record<string, unknown>>(role: string, uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`set role ${role}`)
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? ''])
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role')
  }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- loosely shaped JSON in assertions
type Snapshot = Record<string, any>
type Result = { applied: string[]; pending: string[] }
const apply = async (uid: string | null, ops: unknown[]) =>
  (await as<{ r: Result }>(uid ? 'authenticated' : 'anon', uid, `select public.apply_progress_ops($1::jsonb) as r`, [JSON.stringify(ops)]))[0].r
const snapshot = async (uid: string) => (await as<{ p: Record<string, unknown> }>('authenticated', uid, `select public.my_progress() as p`))[0].p as Snapshot

let n = 0
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[ADMIN, 'Admin'], [STUDENT, 'Sam'], [OTHER, 'Alex']])
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [uid, `${name}@example.com`, JSON.stringify({ display_name: name })])
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [ADMIN])
  const items = [
    { kind: 'unit', key: 'eco100', unitId: 'eco100', body: { code: 'ECO100', name: 'Economics', accent: 'indigo', periodLabel: 'Topic', displayOrder: 1, description: '' } },
    { kind: 'week', key: 'eco100.w1', unitId: 'eco100', weekNumber: 1, body: { title: 'Intro', shortTitle: 'Intro' } },
    { kind: 'lesson', key: 'eco100.w1.scarcity', unitId: 'eco100', weekNumber: 1, body: { title: 'Scarcity', summary: '', displayOrder: 1, blocks: [{ type: 'paragraph', text: 'x' }] } },
    { kind: 'question', key: 'eco100.t1-w1', unitId: 'eco100', weekNumber: 1, body: { type: 'tf', prompt: 'Wants are unlimited.', answer: true, explanation: 'Yes.', source: 'extra', kind: 'concept' } },
  ]
  const [{ rid }] = await as<{ rid: string }>('service_role', null, `select public.create_draft_release($1::jsonb) as rid`, [JSON.stringify({ title: 'Seed' })])
  await as('service_role', null, `select public.add_release_items($1, $2::jsonb)`, [rid, JSON.stringify(items)])
  await as('service_role', null, `select public.submit_release($1)`, [rid])
  const [{ r }] = await as<{ r: { ok: boolean } }>('authenticated', ADMIN, `select public.publish_release($1) as r`, [rid])
  expect(r.ok).toBe(true)
}, 60_000)

describe('progress sync', () => {
  it('visitors who are not signed in cannot save progress', async () => {
    await expect(apply(null, [])).rejects.toThrow(/permission denied|Sign in/)
  })

  it('saves lessons, bookmarks, cards, answers, attempts and focus sessions by key', async () => {
    const attempt = id()
    const session = id()
    const ops = [
      { id: id(), type: 'lesson_open', key: 'eco100.w1.scarcity', at: '2026-12-01T01:00:00Z' },
      { id: id(), type: 'lesson_complete', key: 'eco100.w1.scarcity', done: true, at: '2026-12-01T01:10:00Z' },
      { id: id(), type: 'bookmark', key: 'eco100.w1.scarcity', on: true, at: '2026-12-01T01:11:00Z' },
      { id: id(), type: 'card', key: 'eco100.w1.term-1', unit: 'eco100', status: 'known', at: '2026-12-01T01:12:00Z' },
      { id: id(), type: 'answer', attemptId: attempt, unit: 'eco100', mode: 'ordered', title: 'Topic 1 practice', key: 'eco100.t1-w1', correct: false, response: { choice: 1 }, at: '2026-12-01T01:13:00Z' },
      { id: id(), type: 'attempt_finish', attemptId: attempt, unit: 'eco100', mode: 'ordered', title: 'Topic 1 practice', score: 0, total: 1, at: '2026-12-01T01:14:00Z' },
      { id: id(), type: 'focus', sessionId: session, unit: 'eco100', label: 'Revision', startedAt: '2026-12-01T00:30:00Z', plannedSeconds: 1500, focusedSeconds: 1500, completed: true, at: '2026-12-01T00:55:00Z' },
    ]
    const r = await apply(STUDENT, ops)
    expect(r.pending).toEqual([])
    expect(r.applied).toHaveLength(ops.length)

    const p = await snapshot(STUDENT)
    expect(p.lessons['eco100.w1.scarcity'].status).toBe('completed')
    expect(p.bookmarks['eco100.w1.scarcity']).toBeGreaterThan(0)
    expect(p.cards).toEqual({ 'eco100.w1.term-1': 'known' })
    expect(p.answers['eco100.t1-w1'].correct).toBe(false)
    expect(p.attempts).toHaveLength(1)
    expect(p.attempts[0]).toMatchObject({ title: 'Topic 1 practice', score: 0, total: 1, unitId: 'eco100' })
    expect(p.focus[0]).toMatchObject({ focusedSeconds: 1500, completed: true })

    // Sending the same batch again (e.g. after a dropped connection) changes nothing.
    await apply(STUDENT, ops)
    expect(await snapshot(STUDENT)).toEqual(p)
  })

  it('keeps actions for content that is not published yet so they can be retried', async () => {
    const op = { id: id(), type: 'lesson_open', key: 'eco100.w9.future', at: '2026-12-01T02:00:00Z' }
    expect(await apply(STUDENT, [op])).toEqual({ applied: [], pending: [op.id] })
  })

  it('un-marking works for lessons, bookmarks and cards', async () => {
    await apply(STUDENT, [
      { id: id(), type: 'lesson_complete', key: 'eco100.w1.scarcity', done: false },
      { id: id(), type: 'bookmark', key: 'eco100.w1.scarcity', on: false },
      { id: id(), type: 'card', key: 'eco100.w1.term-1', unit: 'eco100', status: null },
    ])
    const p = await snapshot(STUDENT)
    expect(p.lessons['eco100.w1.scarcity'].status).toBe('in_progress')
    expect(p.bookmarks).toEqual({})
    expect(p.cards).toEqual({})
  })

  it("one student's progress is invisible to another, and cannot be written into theirs", async () => {
    const p = await snapshot(OTHER)
    expect(p).toMatchObject({ lessons: {}, bookmarks: {}, cards: {}, answers: {}, attempts: [], focus: [] })
    // Reusing someone else's attempt id does not let you add answers to their attempt.
    const [{ id: theirs }] = await as<{ id: string }>('authenticated', STUDENT, `select id from public.quiz_attempts limit 1`)
    await expect(apply(OTHER, [{ id: id(), type: 'answer', attemptId: theirs, unit: 'eco100', mode: 'ordered', key: 'eco100.t1-w1', correct: true }])).rejects.toThrow(/row-level security|violates/)
  })

  it('times from the future are clamped to now', async () => {
    await apply(STUDENT, [{ id: id(), type: 'lesson_open', key: 'eco100.w1.scarcity', at: '2099-01-01T00:00:00Z' }])
    const p = await snapshot(STUDENT)
    expect(p.lessons['eco100.w1.scarcity'].lastOpened).toBeLessThanOrEqual(Date.now() + 1000)
  })

  it('unknown action types are rejected', async () => {
    await expect(apply(STUDENT, [{ id: id(), type: 'make_admin' }])).rejects.toThrow(/Unknown progress action/)
  })
})
