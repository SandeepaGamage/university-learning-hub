// @vitest-environment node
/**
 * Database security and publishing tests. Runs every migration in an in-memory Postgres (PGlite)
 * on top of a small stand-in for Supabase's auth schema and API roles, then acts as Claude,
 * an admin, students and anonymous visitors.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

const dir = join(__dirname, '..')
let db: PGlite

const ADMIN = '00000000-0000-4000-8000-00000000000a'
const STUDENT = '00000000-0000-4000-8000-00000000000b'
const OTHER = '00000000-0000-4000-8000-00000000000c'

type Role = 'anon' | 'authenticated' | 'service_role' | 'content_publisher'

/** Run SQL as an API role (and logged-in user), the way Supabase would for a browser request. */
async function as<T = Record<string, unknown>>(role: Role, uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`set role ${role}`)
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? ''])
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role')
  }
}
const student = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => as<T>('authenticated', STUDENT, sql, params)
const admin = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => as<T>('authenticated', ADMIN, sql, params)
const server = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => as<T>('service_role', null, sql, params)

async function rejects(p: Promise<unknown>, pattern: RegExp) {
  await expect(p).rejects.toThrow(pattern)
}

// ---- Content fixtures (bodies follow the content file shapes) ----
const unit = { kind: 'unit', key: 'eco100', unitId: 'eco100', body: { code: 'ECO100', name: 'Economics for Business', accent: 'indigo', periodLabel: 'Topic', displayOrder: 1, description: '' } }
const week1 = { kind: 'week', key: 'eco100.w1', unitId: 'eco100', weekNumber: 1, body: { title: 'Introduction', shortTitle: 'Intro' } }
const lesson = (title: string) => ({ kind: 'lesson', key: 'eco100.w1.scarcity', unitId: 'eco100', weekNumber: 1, body: { title, summary: '', displayOrder: 1, blocks: [{ type: 'paragraph', text: title }] } })
const mcq = (answer = 1) => ({ kind: 'question', key: 'eco100.t1-w1', unitId: 'eco100', weekNumber: 1, body: { type: 'mcq', prompt: 'Scarcity means?', options: ['Plenty', 'Limited resources'], answer, explanation: 'Resources are limited.', source: 'workshop', kind: 'concept' } })
const tf = { kind: 'question', key: 'eco100.t1-x1', unitId: 'eco100', weekNumber: 1, body: { type: 'tf', prompt: 'Wants are unlimited.', answer: true, explanation: 'Yes.', source: 'extra', kind: 'concept' } }
const quiz = { kind: 'quiz', key: 'eco100.q1', unitId: 'eco100', body: { title: 'Quiz 1', description: '', weekNumbers: [1] } }

async function draft(title: string, items: unknown[], previous?: string) {
  const [{ id }] = await server<{ id: string }>(`select public.create_draft_release($1::jsonb) as id`, [JSON.stringify({ title, previousReleaseId: previous ?? null })])
  await server(`select public.add_release_items($1, $2::jsonb)`, [id, JSON.stringify(items)])
  await server(`select public.submit_release($1)`, [id])
  return id
}
const publish = async (id: string) => (await admin<{ r: { ok: boolean; error?: string } }>(`select public.publish_release($1) as r`, [id]))[0].r
const releaseStatus = async (id: string) => (await db.query<{ status: string }>(`select status from public.content_releases where id = $1`, [id])).rows[0].status
const itemId = async (key: string) => (await db.query<{ id: string }>(`select id from public.content_items where key = $1`, [key])).rows[0].id

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort())
    await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [id, name] of [[ADMIN, 'Admin'], [STUDENT, 'Sam'], [OTHER, 'Alex']])
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${name}@example.com`, JSON.stringify({ display_name: name, role: 'admin' })])
  // Admins are made only by a migration run by the project owner.
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [ADMIN])
}, 60_000)

describe('accounts and roles', () => {
  it('new sign-ups become students, even if they ask to be admin', async () => {
    const rows = await student<{ role: string; display_name: string }>(`select role, display_name from public.profiles`)
    expect(rows).toEqual([{ role: 'student', display_name: 'Sam' }])
  })

  it('a student can rename themselves but cannot change their role', async () => {
    await student(`update public.profiles set display_name = 'Sammy' where id = $1`, [STUDENT])
    await rejects(student(`update public.profiles set role = 'admin' where id = $1`, [STUDENT]), /permission denied/)
    expect((await student<{ role: string }>(`select role from public.profiles`))[0].role).toBe('student')
  })

  it("a student cannot see or change someone else's profile", async () => {
    await student(`update public.profiles set display_name = 'hacked' where id = $1`, [OTHER])
    const other = await db.query<{ display_name: string }>(`select display_name from public.profiles where id = $1`, [OTHER])
    expect(other.rows[0].display_name).toBe('Alex')
    expect((await student(`select * from public.profiles where id = $1`, [OTHER])).length).toBe(0)
  })

  it('anonymous visitors read nothing', async () => {
    await rejects(as('anon', null, `select * from public.profiles`), /permission denied/)
    await rejects(as('anon', null, `select * from public.published_content`), /permission denied/)
  })
})

describe('publishing simulation', () => {
  let r1: string
  let attemptVersion: string

  it('1. Claude uploads a draft release; it is hidden from students', async () => {
    r1 = await draft('ECO100 - Week 1', [lesson('Scarcity'), mcq(), tf, quiz, week1, unit])
    expect(await releaseStatus(r1)).toBe('in_review')
    expect(await student(`select * from public.published_content`)).toEqual([])
    expect(await student(`select * from public.content_versions`)).toEqual([])
    expect(await student(`select * from public.content_releases`)).toEqual([])
    expect((await admin(`select * from public.content_versions`)).length).toBe(6)
  })

  it('2. students and Claude cannot publish; students cannot write content', async () => {
    await rejects(student(`select public.publish_release($1)`, [r1]), /Only an admin/)
    await rejects(server(`select public.publish_release($1)`, [r1]), /Only an admin/)
    await rejects(student(`select public.create_draft_release('{"title":"x"}')`), /permission denied/)
    await rejects(student(`insert into public.content_items (unit_id, kind, key) values ('eco100','unit','eco100')`), /permission denied/)
    await rejects(admin(`update public.content_items set status = 'published'`), /permission denied/)
    expect(await releaseStatus(r1)).toBe('in_review')
  })

  it('3. an admin approves and everything goes live at once', async () => {
    expect(await publish(r1)).toEqual({ ok: true, added: 6, updated: 0, removed: 0 })
    const rows = await student<{ key: string; version: number }>(`select key, version from public.published_content order by key`)
    expect(rows.map((r) => r.key)).toEqual(['eco100', 'eco100.q1', 'eco100.t1-w1', 'eco100.t1-x1', 'eco100.w1', 'eco100.w1.scarcity'])
    expect(rows.every((r) => r.version === 1)).toBe(true)
  })

  it('4. a student records progress, answers, bookmarks, flashcards and focus time', async () => {
    const lessonId = await itemId('eco100.w1.scarcity')
    const qId = await itemId('eco100.t1-w1')
    attemptVersion = (await student<{ version_id: string }>(`select version_id from public.published_content where key = 'eco100.t1-w1'`))[0].version_id
    await student(`insert into public.lesson_progress (user_id, lesson_id, status, completed_version, completed_at) values ($1, $2, 'completed', 1, now())`, [STUDENT, lessonId])
    await student(`insert into public.quiz_attempts (id, user_id, unit_id, mode, score, total) values ('10000000-0000-4000-8000-000000000001', $1, 'eco100', 'practice', 1, 1)`, [STUDENT])
    await student(`insert into public.attempt_answers (id, attempt_id, user_id, question_id, question_version_id, response, correct) values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', $1, $2, $3, '1', true)`, [STUDENT, qId, attemptVersion])
    await student(`insert into public.bookmarks (user_id, item_id) values ($1, $2)`, [STUDENT, lessonId])
    await student(`insert into public.flashcard_progress (user_id, unit_id, card_key, status) values ($1, 'eco100', 'eco100.w1.card-1', 'known')`, [STUDENT])
    await student(`insert into public.focus_sessions (id, user_id, started_at, planned_seconds, focused_seconds, completed) values ('30000000-0000-4000-8000-000000000001', $1, now(), 1500, 1500, true)`, [STUDENT])
    // Sending the same offline row twice is harmless.
    await student(`insert into public.focus_sessions (id, user_id, started_at, planned_seconds) values ('30000000-0000-4000-8000-000000000001', $1, now(), 1500) on conflict (id) do nothing`, [STUDENT])
  })

  it('5. other students cannot see or write that progress', async () => {
    const lessonId = await itemId('eco100.w1.scarcity')
    for (const t of ['lesson_progress', 'quiz_attempts', 'attempt_answers', 'bookmarks', 'flashcard_progress', 'focus_sessions'])
      expect(await as('authenticated', OTHER, `select * from public.${t}`), t).toEqual([])
    await rejects(as('authenticated', OTHER, `insert into public.bookmarks (user_id, item_id) values ($1, $2)`, [STUDENT, lessonId]), /row-level security/)
    await rejects(
      as('authenticated', OTHER, `insert into public.attempt_answers (id, attempt_id, user_id, question_id, question_version_id, response, correct) values (gen_random_uuid(), '10000000-0000-4000-8000-000000000001', $1, $2, $3, '0', true)`, [OTHER, await itemId('eco100.t1-w1'), attemptVersion]),
      /row-level security/,
    )
  })

  it('6. the admin requests changes; Claude makes revision 2 with a rewrite and a fix', async () => {
    const r2 = await draft('ECO100 - Week 1 fixes', [{ ...lesson('Scarcity, rewritten'), changeSize: 'major' }, mcq(1)])
    await admin(`select public.request_release_changes($1, 'Please add an example')`, [r2])
    expect(await releaseStatus(r2)).toBe('changes_requested')
    await rejects(publish(r2), /Only a release waiting for review/)
    const notes = await admin<{ body: string }>(`select body from public.review_notes where release_id = $1`, [r2])
    expect(notes[0].body).toBe('Please add an example')

    // Revision 2 is a new release; versions keep counting up.
    const r3 = await draft('ECO100 - Week 1 fixes (revision 2)', [{ ...lesson('Scarcity, with an example'), changeSize: 'major' }, mcq(1)], r2)
    expect((await admin<{ revision: number }>(`select revision from public.content_releases where id = $1`, [r3]))[0].revision).toBe(2)
    expect(await publish(r3)).toEqual({ ok: true, added: 0, updated: 2, removed: 0 })
    const live = await student<{ version: number; body: { title: string } }>(`select version, body from public.published_content where key = 'eco100.w1.scarcity'`)
    expect(live[0].version).toBe(3)
    expect(live[0].body.title).toBe('Scarcity, with an example')
  })

  it('7. student progress is unchanged after publishing, and old answers still point at the version answered', async () => {
    const progress = await student<{ status: string; completed_version: number }>(`select status, completed_version from public.lesson_progress`)
    expect(progress).toEqual([{ status: 'completed', completed_version: 1 }])
    expect((await student(`select * from public.bookmarks`)).length).toBe(1)
    expect((await student(`select * from public.flashcard_progress`)).length).toBe(1)
    expect((await student(`select * from public.focus_sessions`)).length).toBe(1)
    const old = await student<{ version: number }>(
      `select v.version from public.attempt_answers a join public.content_versions v on v.id = a.question_version_id`,
    )
    expect(old).toEqual([{ version: 1 }])
    // The "updated since you finished" check: a newer major version exists.
    const changed = await student<{ changed: boolean }>(
      `select exists (select 1 from public.content_versions v join public.lesson_progress p on p.lesson_id = v.item_id where v.published_at is not null and v.version > p.completed_version and v.change_size = 'major') as changed`,
    )
    expect(changed[0].changed).toBe(true)
  })

  it('8. a release that conflicts with a newer one fails safely and changes nothing', async () => {
    const a = await draft('Edit A', [lesson('Edit A')])
    const b = await draft('Edit B', [lesson('Edit B')])
    expect((await publish(a)).ok).toBe(true)
    const res = await publish(b)
    expect(res.ok).toBe(false)
    expect(res.error).toMatch(/Conflict: eco100.w1.scarcity/)
    expect(await releaseStatus(b)).toBe('failed')
    const live = await student<{ body: { title: string } }>(`select body from public.published_content where key = 'eco100.w1.scarcity'`)
    expect(live[0].body.title).toBe('Edit A')
    const log = await admin<{ action: string }>(`select action from public.audit_log where release_id = $1 order by id`, [b])
    expect(log.map((l) => l.action)).toEqual(['draft_created', 'submitted_for_review', 'publish_failed'])
  })

  it('9. invalid or unsafe content never gets in, and a broken site is refused', async () => {
    const [{ id }] = await server<{ id: string }>(`select public.create_draft_release('{"title":"Bad"}'::jsonb) as id`)
    await rejects(server(`select public.add_release_items($1, $2::jsonb)`, [id, JSON.stringify([mcq(5)])]), /answer must point at one of the options/)
    const script = { ...lesson('x'), body: { title: 'x', blocks: [{ type: 'paragraph', text: '<script>alert(1)</script>' }] } }
    await rejects(server(`select public.add_release_items($1, $2::jsonb)`, [id, JSON.stringify([script])]), /HTML or script/)
    // Removing week 1 while its lessons and quiz are live would break the site.
    const r = await draft('Remove week', [{ ...week1, action: 'remove' }])
    const res = await publish(r)
    expect(res.ok).toBe(false)
    expect(await student(`select key from public.published_content where key = 'eco100.w1'`)).toEqual([{ key: 'eco100.w1' }])
  })

  it('10. removing a question archives it; history and student answers are kept forever', async () => {
    const r = await draft('Remove a question', [{ ...mcq(), action: 'remove' }])
    expect(await publish(r)).toEqual({ ok: true, added: 0, updated: 0, removed: 1 })
    expect(await student(`select key from public.published_content where key = 'eco100.t1-w1'`)).toEqual([])
    expect((await student(`select * from public.attempt_answers`)).length).toBe(1)
    // Nobody, not even the database owner, can delete or rewrite content history.
    await rejects(db.query(`delete from public.content_versions`), /never deleted/)
    await rejects(db.query(`update public.content_versions set body = '{}'`), /cannot be changed/)
    await rejects(db.query(`delete from public.audit_log`), /never deleted/)
  })
})

describe('publishing cannot touch student data', () => {
  it('the publisher role has no access to any student table', async () => {
    for (const t of ['profiles', 'lesson_progress', 'bookmarks', 'quiz_attempts', 'attempt_answers', 'flashcard_progress', 'learning_events', 'focus_sessions']) {
      await rejects(as('content_publisher', null, `select 1 from public.${t}`), /permission denied/)
      await rejects(as('content_publisher', null, `delete from public.${t}`), /permission denied/)
    }
  })

  it('the publish function runs as the publisher role', async () => {
    const owner = await db.query<{ owner: string }>(`select pg_get_userbyid(proowner) as owner from pg_proc where proname = '_apply_release'`)
    expect(owner.rows[0].owner).toBe('content_publisher')
    await rejects(student(`select public._apply_release(gen_random_uuid(), null)`), /permission denied/)
    await rejects(server(`select public._apply_release(gen_random_uuid(), null)`), /permission denied/)
  })
})
