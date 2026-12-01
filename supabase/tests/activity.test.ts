// @vitest-environment node
/** Study goals and activity: days follow the student's time zone, nothing is counted twice, goals cannot rewrite history, and it all stays private. */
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
type Json = Record<string, any>
const activity = async (uid: string | null, from: string, to: string, tz: string) =>
  (await as<{ a: Json }>(uid, `select public.my_activity($1::date, $2::date, $3) as a`, [from, to, tz]))[0].a
const goals = async (uid: string, ops: unknown[]) => (await as<{ r: Json }>(uid, `select public.apply_goal_ops($1::jsonb) as r`, [JSON.stringify(ops)]))[0].r
const stats = async (uid: string, from: string, to: string) => (await as<{ s: Json }>(uid, `select public.my_question_stats($1::timestamptz, $2::timestamptz) as s`, [from, to]))[0].s

let n = 0
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`
const items: Record<string, { item: string; version: string }> = {}

async function seedContent() {
  const [{ id: release }] = (await db.query<{ id: string }>(`insert into public.content_releases (title) values ('Seed') returning id`)).rows
  const add = async (key: string, kind: string, week: number | null) => {
    const [{ id: item }] = (await db.query<{ id: string }>(`insert into public.content_items (unit_id, kind, key, week_number) values ('eco100', $1, $2, $3) returning id`, [kind, key, week])).rows
    const [{ id: version }] = (await db.query<{ id: string }>(`insert into public.content_versions (item_id, version, release_id, body) values ($1, 1, $2, '{}') returning id`, [item, release])).rows
    await db.query(`update public.content_items set status = 'published', live_version_id = $2 where id = $1`, [item, version])
    await db.query(`update public.content_versions set published_at = now() where id = $1`, [version])
    items[key] = { item, version }
  }
  await add('eco100', 'unit', null)
  await add('eco100.w1.scarcity', 'lesson', 1)
  await add('eco100.t1-w1', 'question', 1)
  await add('eco100.t1-w2', 'question', 1)
}

async function answer(uid: string, key: string, at: string, correct: boolean) {
  const attempt = id()
  await as(uid, `insert into public.quiz_attempts (id, user_id, unit_id, mode) values ($1, $2, 'eco100', 'practice')`, [attempt, uid])
  await as(uid, `insert into public.attempt_answers (id, attempt_id, user_id, question_id, question_version_id, response, correct, answered_at) values ($1, $2, $3, $4, $5, '1', $6, $7)`, [id(), attempt, uid, items[key].item, items[key].version, correct, at])
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[SAM, 'Sam'], [ALEX, 'Alex']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [uid, `${name}@example.com`])
  await seedContent()

  // 20:00 UTC on 1 Dec is 01:30 on 2 Dec in Colombo.
  await as(SAM, `insert into public.focus_sessions (id, user_id, started_at, planned_seconds, focused_seconds, completed) values ($1, $2, '2026-12-01T20:00:00Z', 1500, 1500, true), ($3, $2, '2026-12-01T08:00:00Z', 1500, 600, false)`, [id(), SAM, id()])
  await as(SAM, `insert into public.lesson_progress (user_id, lesson_id, status, completed_version, completed_at) values ($1, $2, 'completed', 1, '2026-12-01T08:30:00Z')`, [SAM, items['eco100.w1.scarcity'].item])
  await answer(SAM, 'eco100.t1-w1', '2026-12-01T09:00:00Z', false)
  await answer(SAM, 'eco100.t1-w1', '2026-12-01T09:05:00Z', true)
  await answer(SAM, 'eco100.t1-w2', '2026-12-01T09:10:00Z', true)
  await as(SAM, `insert into public.card_reviews (id, user_id, card_key, rating, reviewed_at, review_day) values ($1, $2, 'eco100.w1.c1', 'good', '2026-12-01T09:00:00Z', '2026-12-01'), ($3, $2, 'eco100.w1.c2', 'again', '2026-12-01T09:01:00Z', '2026-12-01')`, [id(), SAM, id()])
  // Alex studies too, but none of it may show up for Sam.
  await as(ALEX, `insert into public.focus_sessions (id, user_id, started_at, planned_seconds, focused_seconds) values ($1, $2, '2026-12-01T09:00:00Z', 1500, 3000)`, [id(), ALEX])
  await answer(ALEX, 'eco100.t1-w1', '2026-12-01T09:00:00Z', false)
}, 60_000)

describe('study activity', () => {
  it('counts each kind of study per day in the student time zone', async () => {
    const a = await activity(SAM, '2026-11-30', '2026-12-03', 'Asia/Colombo')
    expect(a.days).toEqual({
      // 10 focused minutes, 1 lesson, 2 different questions (one answered twice), 2 card reviews.
      '2026-12-01': { m: 10, l: 1, q: 2, c: 2 },
      '2026-12-02': { m: 25 },
    })
    const utc = await activity(SAM, '2026-11-30', '2026-12-03', 'UTC')
    expect(utc.days['2026-12-01']).toEqual({ m: 35, l: 1, q: 2, c: 2 })
  })

  it('falls back to UTC for an unknown time zone and refuses huge ranges', async () => {
    const a = await activity(SAM, '2026-12-01', '2026-12-01', 'Not/AZone')
    expect(a.days['2026-12-01'].m).toBe(35)
    await expect(activity(SAM, '2025-01-01', '2026-12-01', 'UTC')).rejects.toThrow(/400 days/)
  })

  it('only shows a student their own activity, and nothing to signed-out visitors', async () => {
    const a = await activity(ALEX, '2026-12-01', '2026-12-01', 'UTC')
    expect(a.days).toEqual({ '2026-12-01': { m: 50, q: 1 } })
    await expect(activity(null, '2026-12-01', '2026-12-01', 'UTC')).rejects.toThrow(/permission denied/)
  })
})

describe('study goals', () => {
  const today = new Date().toISOString().slice(0, 10)
  it('saves a goal for today; the newest change wins', async () => {
    const now = new Date().toISOString()
    const earlier = new Date(Date.now() - 60_000).toISOString()
    await goals(SAM, [{ id: 'g1', type: 'goal', day: today, kind: 'minutes', target: 30, at: now }])
    const r = await goals(SAM, [{ id: 'g2', type: 'goal', day: today, kind: 'questions', target: 5, at: earlier }])
    expect(r.applied).toEqual(['g2'])
    const a = await activity(SAM, today, today, 'UTC')
    expect(a.goals).toEqual([{ day: today, kind: 'minutes', target: 30 }])
  })

  it('cannot start a goal in the past to rescue a streak', async () => {
    await expect(goals(SAM, [{ id: 'g3', type: 'goal', day: '2026-01-01', kind: 'any', target: 1 }])).rejects.toThrow(/only start today/)
  })

  it('rejects bad goals', async () => {
    await expect(goals(SAM, [{ id: 'g4', type: 'goal', day: today, kind: 'pages', target: 1 }])).rejects.toThrow()
    await expect(goals(SAM, [{ id: 'g5', type: 'goal', day: today, kind: 'minutes', target: 0 }])).rejects.toThrow()
    await expect(goals(SAM, [{ id: 'g6', type: 'note', day: today }])).rejects.toThrow(/Unknown goal action/)
  })

  it('keeps goals private', async () => {
    expect((await activity(ALEX, today, today, 'UTC')).goals).toEqual([])
    expect(await as(ALEX, `select * from public.study_goals`)).toEqual([])
    await expect(as(null, `select * from public.study_goals`)).rejects.toThrow(/permission denied/)
  })
})

describe('question stats', () => {
  it('gives answers, right answers and whether the last one was right, per question', async () => {
    expect(await stats(SAM, '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z')).toEqual({ 'eco100.t1-w1': [2, 1, true], 'eco100.t1-w2': [1, 1, true] })
    expect(await stats(SAM, '2026-12-01T09:01:00Z', '2026-12-02T00:00:00Z')).toEqual({ 'eco100.t1-w1': [1, 1, true], 'eco100.t1-w2': [1, 1, true] })
    expect(await stats(ALEX, '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z')).toEqual({ 'eco100.t1-w1': [1, 0, false] })
    await expect(as(null, `select public.my_question_stats(now(), now())`)).rejects.toThrow(/permission denied/)
  })
})
