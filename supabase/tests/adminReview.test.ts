// @vitest-environment node
/** The admin review screen's database functions: staging site content, reading changes, abandoning drafts. */
import { beforeAll, describe, expect, it } from 'vitest'
import { ADMIN, STUDENT, createDb } from './harness'

let t: Awaited<ReturnType<typeof createDb>>
const admin = <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => t.as<T>('authenticated', ADMIN, sql, p)
const student = <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => t.as<T>('authenticated', STUDENT, sql, p)
const stage = async (p: object) => (await admin<{ id: string }>(`select public.admin_stage_release($1::jsonb) as id`, [JSON.stringify(p)]))[0].id
const status = async (id: string) => (await t.db.query<{ status: string }>(`select status from public.content_releases where id = $1`, [id])).rows[0].status

const unit = { kind: 'unit', key: 'eco100', unitId: 'eco100', body: { code: 'ECO100', name: 'Economics', accent: 'indigo', periodLabel: 'Topic', displayOrder: 1, description: '' } }
const week = { kind: 'week', key: 'eco100.w1', unitId: 'eco100', weekNumber: 1, body: { title: 'Intro', shortTitle: 'Intro' } }
const lesson = (text: string) => ({ kind: 'lesson', key: 'eco100.w1.scarcity', unitId: 'eco100', weekNumber: 1, body: { title: 'Scarcity', summary: '', displayOrder: 1, blocks: [{ type: 'paragraph', text }] } })

beforeAll(async () => {
  t = await createDb()
}, 60_000)

describe('staging content from the site files', () => {
  it('students cannot stage content', async () => {
    await expect(student(`select public.admin_stage_release($1::jsonb)`, [JSON.stringify({ title: 'x', items: [unit] })])).rejects.toThrow(/Only an admin/)
  })

  it('an upload in several parts becomes one release waiting for review, and nothing goes live', async () => {
    const id = await stage({ title: 'First import', items: [unit, week] })
    expect(await status(id)).toBe('draft')
    await stage({ releaseId: id, items: [lesson('v1')], submit: true })
    expect(await status(id)).toBe('in_review')
    expect(await student(`select key from public.published_content`)).toEqual([])
    const [{ created_by }] = (await t.db.query<{ created_by: string }>(`select created_by from public.content_releases where id = $1`, [id])).rows
    expect(created_by).toMatch(/claude/)
    // Once sent for review it cannot be added to.
    await expect(stage({ releaseId: id, items: [] })).rejects.toThrow(/Only a draft/)
    expect((await admin<{ r: { ok: boolean } }>(`select public.publish_release($1) as r`, [id]))[0].r.ok).toBe(true)
  })

  it('shows each change next to the version it replaces', async () => {
    const id = await stage({ title: 'Fix wording', items: [lesson('v2')], submit: true })
    const rows = await admin<{ item_key: string; action: string; new_version: number; old_version: number; new_body: { blocks: { text: string }[] }; old_body: { blocks: { text: string }[] } }>(
      `select * from public.release_changes($1)`,
      [id],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ item_key: 'eco100.w1.scarcity', action: 'update', new_version: 2, old_version: 1 })
    expect(rows[0].new_body.blocks[0].text).toBe('v2')
    expect(rows[0].old_body.blocks[0].text).toBe('v1')
    // Students see nothing about drafts.
    expect(await student(`select * from public.release_changes($1)`, [id])).toEqual([])
  })

  it('an unsent draft can be abandoned; nothing in it is published', async () => {
    const id = await stage({ title: 'Interrupted', items: [lesson('never live')] })
    await admin(`select public.abandon_draft_release($1)`, [id])
    expect(await status(id)).toBe('rejected')
    const live = await student<{ body: { blocks: { text: string }[] } }>(`select body from public.published_content where key = 'eco100.w1.scarcity'`)
    expect(live[0].body.blocks[0].text).toBe('v1')
    await expect(student(`select public.abandon_draft_release($1)`, [id])).rejects.toThrow(/Only an admin/)
  })

  it('bad content is refused while staging', async () => {
    await expect(stage({ title: 'Bad', items: [{ ...lesson('x'), body: { title: 'No blocks' } }] })).rejects.toThrow(/eco100.w1.scarcity/)
  })
})
