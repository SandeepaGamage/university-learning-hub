// @vitest-environment node
/**
 * The admin screen's "Bring in content changes" flow on the real migrated content: plan the
 * differences, upload them in parts as one release, publish, then confirm nothing is left to stage.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { releaseItemsForUnit, type ReleaseItem } from '../../src/content/releaseItems'
import { chunk, planRelease, type PublishedRow } from '../../src/features/admin/plan'
import { ADMIN, createDb } from './harness'

const contentDir = join(__dirname, '..', '..', 'content')
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'))

describe.skipIf(!existsSync(contentDir))('staging the site content files', () => {
  it('first import, then only real edits are staged', async () => {
    const { as } = await createDb()
    const admin = <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => as<T>('authenticated', ADMIN, sql, p)
    const units = readdirSync(contentDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    const bundle: ReleaseItem[] = units.flatMap((u) => {
      const files = (sub: string) => readdirSync(join(contentDir, u, sub)).sort().map((f) => read(join(contentDir, u, sub, f)))
      return releaseItemsForUnit(read(join(contentDir, u, 'unit.json')), files('weeks'), files('questions'))
    })
    const published = () => admin<PublishedRow>(`select key, kind::text as kind, unit_id, week_number, body from public.published_content`)
    const stageAll = async (items: ReleaseItem[], title: string) => {
      let id: string | null = null
      const parts = chunk(items)
      for (const [i, part] of parts.entries())
        id = (await admin<{ id: string }>(`select public.admin_stage_release($1::jsonb) as id`, [JSON.stringify({ releaseId: id, title, items: part, submit: i === parts.length - 1 })]))[0].id
      return id!
    }

    const first = planRelease(bundle, await published(), units)
    expect(first.items).toHaveLength(1113)
    const id = await stageAll(first.items, 'Initial import')
    const r = (await admin<{ r: { ok: boolean; added: number } }>(`select public.publish_release($1) as r`, [id]))[0].r
    expect(r).toMatchObject({ ok: true, added: 1113 })

    // What the database stores compares equal to the files, so nothing is staged again.
    expect(planRelease(bundle, await published(), units).items).toEqual([])

    // One edited lesson and one deleted question become one update and one removal.
    const edited = bundle.map((i) => (i.key === 'acc100.w1.what' ? { ...i, body: { ...i.body, summary: 'Edited summary' } } : i)).filter((i) => i.key !== 'acc100.t1-m1')
    const second = planRelease(edited, await published(), units)
    expect(second.items.map((i) => [i.key, i.action])).toEqual([
      ['acc100.w1.what', 'update'],
      ['acc100.t1-m1', 'remove'],
    ])
    const id2 = await stageAll(second.items, 'Edit')
    expect((await admin<{ r: { ok: boolean; updated: number; removed: number } }>(`select public.publish_release($1) as r`, [id2]))[0].r).toMatchObject({ ok: true, updated: 1, removed: 1 })
  }, 120_000)
})
