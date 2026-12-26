// @vitest-environment node
/** Loads all migrated content into an in-memory copy of the database as one release and publishes it. */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'
import { releaseItemsForUnit } from '../../src/content/releaseItems'

const root = join(__dirname, '..', '..')
const contentDir = join(root, 'content')
const ADMIN = '00000000-0000-4000-8000-00000000000a'
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'))

describe.skipIf(!existsSync(contentDir))('migrated content as a release', () => {
  it('every unit publishes cleanly, with the expected number of items', async () => {
    const db = new PGlite()
    await db.exec(readFileSync(join(root, 'supabase/tests/supabase-stub.sql'), 'utf8'))
    for (const f of readdirSync(join(root, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort())
      await db.exec(readFileSync(join(root, 'supabase/migrations', f), 'utf8'))
    await db.query(`insert into auth.users (id) values ($1)`, [ADMIN])
    await db.query(`update public.profiles set role = 'admin' where id = $1`, [ADMIN])

    const { rows } = await db.query<{ id: string }>(`select public.create_draft_release('{"title":"Initial import"}'::jsonb) as id`)
    const release = rows[0].id
    let expected = 0
    for (const unit of readdirSync(contentDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
      const files = (sub: string) => readdirSync(join(contentDir, unit, sub)).sort().map((f) => read(join(contentDir, unit, sub, f)))
      const items = releaseItemsForUnit(read(join(contentDir, unit, 'unit.json')), files('weeks'), files('questions'))
      expected += items.length
      await db.query(`select public.add_release_items($1, $2::jsonb)`, [release, JSON.stringify(items)])
    }
    await db.query(`select public.submit_release($1)`, [release])
    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${ADMIN}', false);`)
    const res = await db.query<{ r: { ok: boolean; added: number; error?: string } }>(`select public.publish_release($1) as r`, [release])
    expect(res.rows[0].r.error).toBeUndefined()
    expect(res.rows[0].r.added).toBe(expected)
    const counts = await db.query<{ kind: string; n: number }>(`select kind::text, count(*)::int as n from public.published_content group by kind order by kind`)
    expect(Object.fromEntries(counts.rows.map((r) => [r.kind, r.n]))).toEqual({ unit: 4, week: 24, lesson: 223, question: 1076, quiz: 9 })
  }, 60_000)
})
