// @vitest-environment node
/**
 * Email reminders: who is due an email, what it covers, and the rules that stop unwanted or
 * duplicate emails. Each test below is one of the scenarios agreed in the plan.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { createDb } from './harness'

const SAM = '00000000-0000-4000-8000-0000000000e1' // Colombo (UTC+5:30)
const ALEX = '00000000-0000-4000-8000-0000000000e2' // Sydney (UTC+11 in December)
const JO = '00000000-0000-4000-8000-0000000000e3' // New York (UTC-5 in December)

type Job = { log_id: number; email: string; day: string; time_zone: string; assessments: { id: string; title: string; lead: number; due_at: string }[]; study: null | { today: unknown[]; overdue: unknown[]; goal: null | { kind: string; target: number; progress: number }; cards_due: number | null } }

let db: PGlite
let as: Awaited<ReturnType<typeof createDb>>['as']
let n = 0

const save = (uid: string, s: Record<string, unknown>) => as(SAM === uid || ALEX === uid || JO === uid ? 'authenticated' : 'anon', uid, `select public.save_email_settings($1::jsonb) as s`, [JSON.stringify(s)])
const claim = async (at: string) => (await as<{ j: Job[] }>('service_role', null, `select public.email_claim_batch($1::timestamptz) as j`, [at]))[0].j
const mark = (id: number, ok: boolean, err?: string, at = '2026-12-07T14:00:00Z') => as('service_role', null, `select public.email_mark_result($1, $2, null, $3, $4)`, [id, ok, err ?? null, at])
const log = async (uid: string) => (await db.query<{ day: string; kind: string; status: string; tries: number }>(`select to_char(day, 'YYYY-MM-DD') as day, kind, status, tries from public.email_log where user_id = $1 order by id`, [uid])).rows
async function assessment(uid: string, title: string, kind: string, due: string, completed = false) {
  const id = `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
  await db.query(`insert into public.assessments (id, user_id, unit_id, title, kind, due_at, completed) values ($1, $2, 'eco100', $3, $4, $5, $6)`, [id, uid, title, kind, due, completed])
  return id
}

beforeEach(async () => {
  ;({ db, as } = await createDb())
  for (const [uid, name] of [[SAM, 'Sam'], [ALEX, 'Alex'], [JO, 'Jo']]) await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [uid, `${name.toLowerCase()}@example.com`, JSON.stringify({ display_name: name })])
}, 60_000)

describe('email reminders', () => {
  it('1. sends nothing to a student who has not turned email on, or turned it off', async () => {
    await assessment(SAM, 'Quiz 2', 'quiz', '2026-12-08T04:00:00Z')
    expect(await claim('2026-12-07T14:00:00Z')).toEqual([])
    await save(SAM, { time_zone: 'Asia/Colombo', deadlines: true, assessments: true })
    expect(await claim('2026-12-07T14:00:00Z')).toEqual([])
    expect(await log(SAM)).toEqual([])
  })

  it('2. sends deadline reminders on the chosen days before, from the chosen hour, in the student’s time zone', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo', lead_days: [3, 1, 0], remind_hour: 19 })
    // Due 10 Dec, 9:00 am in Colombo.
    const a = await assessment(SAM, 'Essay', 'assignment', '2026-12-10T03:30:00Z')
    expect(await claim('2026-12-07T13:25:00Z')).toEqual([]) // 6:55 pm in Colombo: too early
    const [job] = await claim('2026-12-07T13:35:00Z') // 7:05 pm
    expect(job).toMatchObject({ email: 'sam@example.com', day: '2026-12-07', time_zone: 'Asia/Colombo', study: null })
    expect(job.assessments).toEqual([expect.objectContaining({ id: a, title: 'Essay', lead: 3 })])
    await mark(job.log_id, true)
    expect(await claim('2026-12-08T13:35:00Z')).toEqual([]) // 2 days before: not chosen
    expect((await claim('2026-12-09T13:35:00Z'))[0].assessments[0].lead).toBe(1)
    // On the day the due time (9 am) has passed by 7 pm, so no "on the day" reminder.
    expect(await claim('2026-12-10T13:35:00Z')).toEqual([])
    expect((await log(SAM)).map((r) => [r.day, r.status])).toEqual([['2026-12-07', 'sent'], ['2026-12-08', 'skipped'], ['2026-12-09', 'sending'], ['2026-12-10', 'skipped']])
  })

  it('follows each category switch', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo', lead_days: [1], deadlines: false })
    await assessment(SAM, 'Essay', 'assignment', '2026-12-08T10:00:00Z')
    await assessment(SAM, 'Midterm', 'exam', '2026-12-08T10:00:00Z')
    const [job] = await claim('2026-12-07T14:00:00Z')
    expect(job.assessments.map((x) => x.title)).toEqual(['Midterm'])
  })

  it('3. sends study reminders only when they are on, on the chosen days', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo' })
    await db.query(`insert into public.plan_items (id, user_id, day, kind, title, minutes, source) values (gen_random_uuid(), $1, '2026-12-07', 'lesson', 'Read week 3', 30, 'manual')`, [SAM])
    expect(await claim('2026-12-07T14:00:00Z')).toEqual([]) // Monday, study reminders off
    await db.query(`delete from public.email_log`)
    await save(SAM, { study: true, study_days: [1, 2, 3] })
    const [job] = await claim('2026-12-07T14:00:00Z')
    expect(job.study?.today).toEqual([expect.objectContaining({ title: 'Read week 3', minutes: 30 })])
    // The goal ("study anything") is not met yet, so it is mentioned; no flashcard line unless asked for.
    expect(job.study?.goal).toEqual({ kind: 'any', target: 1, progress: 0 })
    expect(job.study?.cards_due).toBeNull()
    await db.query(`insert into public.plan_items (id, user_id, day, kind, title, minutes, source) values (gen_random_uuid(), $1, '2026-12-12', 'lesson', 'Weekend task', 30, 'manual')`, [SAM])
    expect(await claim('2026-12-12T14:00:00Z')).toEqual([]) // Saturday is not a study day
  })

  it('leaves out a goal already met and counts flashcards due when asked', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo', study: true, flashcards: true, study_days: [1, 2, 3, 4, 5, 6, 7] })
    // 30 focused minutes this morning in Colombo meets the default "study anything" goal.
    await db.query(`insert into public.focus_sessions (id, user_id, started_at, ended_at, planned_seconds, focused_seconds) values (gen_random_uuid(), $1, '2026-12-07T05:00:00Z', '2026-12-07T05:30:00Z', 1800, 1800)`, [SAM])
    await db.query(`insert into public.card_schedules (user_id, card_key, state, due_at) values ($1, 'c.1', 'review', '2026-12-07T10:00:00Z'), ($1, 'c.2', 'review', '2026-12-30T10:00:00Z')`, [SAM])
    const [job] = await claim('2026-12-07T14:00:00Z')
    expect(job.study).toMatchObject({ goal: null, cards_due: 1 })
  })

  it('4. sends nothing for completed assessments', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo', lead_days: [1] })
    await assessment(SAM, 'Quiz 2', 'quiz', '2026-12-08T10:00:00Z', true)
    expect(await claim('2026-12-07T14:00:00Z')).toEqual([])
  })

  it('5. follows an updated due date, and stops for a deleted one', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo', lead_days: [3] })
    const a = await assessment(SAM, 'Essay', 'assignment', '2026-12-10T10:00:00Z')
    const [first] = await claim('2026-12-07T14:00:00Z')
    expect(first.assessments[0]).toMatchObject({ id: a, lead: 3 })
    await mark(first.log_id, true)
    await db.query(`update public.assessments set due_at = '2026-12-11T10:00:00Z' where id = $1`, [a])
    const [second] = await claim('2026-12-08T14:00:00Z')
    expect(second.assessments[0]).toMatchObject({ id: a, lead: 3, due_at: expect.stringContaining('2026-12-11') })
    const b = await assessment(SAM, 'Report', 'assignment', '2026-12-12T10:00:00Z')
    await db.query(`delete from public.assessments where id = $1`, [b])
    expect(await claim('2026-12-09T14:00:00Z')).toEqual([])
  })

  it('6. never sends twice in a day, and tries a failed email again at most 3 times', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo', lead_days: [1] })
    await assessment(SAM, 'Quiz 2', 'quiz', '2026-12-08T10:00:00Z')
    const [job] = await claim('2026-12-07T14:00:00Z')
    expect(await claim('2026-12-07T14:00:00Z')).toEqual([]) // a second run at the same moment
    expect(await claim('2026-12-07T15:00:00Z')).toEqual([]) // still sending
    await mark(job.log_id, false, 'Service busy')
    expect(await claim('2026-12-07T14:05:00Z')).toEqual([]) // waits 10 minutes before trying again
    const [retry] = await claim('2026-12-07T14:15:00Z')
    expect(retry.log_id).toBe(job.log_id)
    await mark(retry.log_id, false, 'Service busy', '2026-12-07T14:15:00Z')
    const [third] = await claim('2026-12-07T14:30:00Z')
    await mark(third.log_id, false, 'Service busy', '2026-12-07T14:30:00Z')
    expect(await claim('2026-12-07T15:00:00Z')).toEqual([])
    expect(await log(SAM)).toEqual([{ day: '2026-12-07', kind: 'daily', status: 'failed', tries: 3 }])
    await mark(third.log_id, true) // a late result for a finished email changes nothing
    expect((await log(SAM))[0].status).toBe('failed')
  })

  it('7. sends at each student’s own reminder time, using the Time zone setting when there is one', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo', lead_days: [1] })
    await save(ALEX, { enabled: true, time_zone: 'Australia/Sydney', lead_days: [1] })
    await save(JO, { enabled: true, time_zone: 'UTC', lead_days: [1] })
    await db.query(`update public.profiles set preferences = preferences || '{"timeZone":"America/New_York"}' where id = $1`, [JO])
    // Due 8 Dec 12:00 UTC: that is 8 Dec in all three places.
    for (const uid of [SAM, ALEX, JO]) await assessment(uid, 'Quiz 2', 'quiz', '2026-12-08T12:00:00Z')
    const who = async (at: string) => (await claim(at)).map((j) => j.email)
    expect(await who('2026-12-07T08:10:00Z')).toEqual(['alex@example.com']) // 7:10 pm in Sydney
    expect(await who('2026-12-07T13:40:00Z')).toEqual(['sam@example.com']) // 7:10 pm in Colombo
    expect(await who('2026-12-07T19:10:00Z')).toEqual([]) // 7:10 pm UTC, but Jo chose New York
    expect(await who('2026-12-08T00:10:00Z')).toEqual(['jo@example.com']) // 7:10 pm on 7 Dec in New York
  })

  it('8. stops after the student turns email off, or uses the link in an email', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo', lead_days: [3, 1] })
    await assessment(SAM, 'Quiz 2', 'quiz', '2026-12-10T10:00:00Z')
    expect(await claim('2026-12-07T14:00:00Z')).toHaveLength(1)
    await save(SAM, { enabled: false })
    expect(await claim('2026-12-09T14:00:00Z')).toEqual([])
    await save(SAM, { enabled: true })
    const token = (await db.query<{ t: string }>(`select unsubscribe_token as t from public.email_settings where user_id = $1`, [SAM])).rows[0].t
    expect((await as<{ ok: boolean }>('service_role', null, `select public.email_unsubscribe($1) as ok`, [token]))[0].ok).toBe(true)
    expect((await as<{ ok: boolean }>('service_role', null, `select public.email_unsubscribe($1) as ok`, ['00000000-0000-4000-8000-000000000000']))[0].ok).toBe(false)
    expect(await claim('2026-12-09T14:00:00Z')).toEqual([])
    expect((await as<{ s: { enabled: boolean } }>('authenticated', SAM, `select public.my_email_settings() as s`))[0].s.enabled).toBe(false)
  })
})

describe('email settings and privacy', () => {
  it('starts switched off, shows the account address, and checks every value', async () => {
    const [{ s }] = await as<{ s: Record<string, unknown> }>('authenticated', SAM, `select public.my_email_settings() as s`)
    expect(s).toMatchObject({ enabled: false, deadlines: true, assessments: true, study: false, flashcards: false, lead_days: [1, 3], remind_hour: 19, study_days: [1, 2, 3, 4, 5], email: 'sam@example.com' })
    expect(s).not.toHaveProperty('unsubscribe_token')
    const [{ s: saved }] = await save(SAM, { enabled: true, lead_days: [7, 0, 7], remind_hour: 8, time_zone: 'Asia/Colombo' })
    expect(saved).toMatchObject({ enabled: true, lead_days: [0, 7], remind_hour: 8, time_zone: 'Asia/Colombo' })
    for (const bad of [{ time_zone: 'Mars/Base' }, { lead_days: [2] }, { lead_days: [] }, { remind_hour: 24 }, { remind_hour: 7.5 }, { study_days: [0] }, { enabled: 'yes' }, { unsubscribe_token: 'x' }])
      await expect(save(SAM, bad)).rejects.toThrow()
    await expect(as('anon', null, `select public.save_email_settings('{"enabled":true}'::jsonb)`)).rejects.toThrow()
  })

  it('keeps settings, history and sending to the student and the server', async () => {
    await save(SAM, { enabled: true, time_zone: 'Asia/Colombo', lead_days: [1] })
    await assessment(SAM, 'Quiz 2', 'quiz', '2026-12-08T10:00:00Z')
    await claim('2026-12-07T14:00:00Z')
    expect(await as('authenticated', SAM, `select day, status from public.email_log`)).toHaveLength(1)
    expect(await as('authenticated', ALEX, `select day from public.email_log`)).toEqual([])
    await expect(as('authenticated', ALEX, `select * from public.email_settings`)).rejects.toThrow()
    await expect(as('authenticated', SAM, `update public.email_settings set enabled = false`)).rejects.toThrow()
    for (const fn of [`public.email_claim_batch()`, `public.email_claim_test('${SAM}')`, `public.email_unsubscribe('${SAM}')`, `public.email_cron_ok('x')`, `public.email_mark_result(1, true)`, `public.email_kick()`])
      await expect(as('authenticated', SAM, `select ${fn}`)).rejects.toThrow(/permission denied/)
  })

  it('allows 3 test emails a day, sent even when nothing is due', async () => {
    const test = async () => (await as<{ j: Job & { kind: string } }>('service_role', null, `select public.email_claim_test($1, '2026-12-07T14:00:00Z') as j`, [SAM]))[0].j
    const job = await test()
    expect(job).toMatchObject({ kind: 'test', email: 'sam@example.com', assessments: [] })
    await test()
    await test()
    await expect(test()).rejects.toThrow(/3 test emails/)
  })

  it('only lets the schedule in with the project’s secret', async () => {
    const ok = async (s: string) => (await as<{ ok: boolean }>('service_role', null, `select public.email_cron_ok($1) as ok`, [s]))[0].ok
    expect(await ok('')).toBe(false)
    await db.query(`insert into vault.decrypted_secrets values ('email_cron_secret', $1)`, ['a'.repeat(64)])
    expect(await ok('a'.repeat(64))).toBe(true)
    expect(await ok('b'.repeat(64))).toBe(false)
  })
})
