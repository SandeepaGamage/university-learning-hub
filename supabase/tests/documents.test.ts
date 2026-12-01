// @vitest-environment node
/** Uploaded documents: only reserved, allowed files, within the space limit, and private to each student. */
import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const dir = join(__dirname, '..')
const SAM = '00000000-0000-4000-8000-00000000000b'
const ALEX = '00000000-0000-4000-8000-00000000000c'
const MB = 1024 * 1024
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
let n = 0
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`
const start = async (uid: string, docId: string, size = MB, mime = 'application/pdf', name = 'Week 1 slides.pdf') =>
  (await as<{ p: string }>(uid, `select public.start_document_upload($1, $2, $3, $4, 'eco100') as p`, [docId, name, mime, size]))[0].p
/** What the Storage service does when the app uploads: insert the file row, as the student. */
const upload = (uid: string, path: string, size = MB, mime = 'application/pdf') =>
  as(uid, `insert into storage.objects (bucket_id, name, owner, metadata) values ('documents', $1, $2, $3)`, [path, uid, JSON.stringify({ size, mimetype: mime })])
const finish = async (uid: string, docId: string) => (await as<{ r: Record<string, unknown> }>(uid, `select public.finish_document_upload($1) as r`, [docId]))[0].r
const usage = async (uid: string) => Number((await as<{ u: string }>(uid, `select public.my_document_usage() as u`))[0].u)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[SAM, 'Sam'], [ALEX, 'Alex']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [uid, `${name}@example.com`])
}, 60_000)

describe('documents', () => {
  it('reserve, upload, finish: the real size is recorded', async () => {
    const d = id()
    const path = await start(SAM, d, 5 * MB)
    expect(path).toBe(`${SAM}/${d}`)
    // Until finished it counts as 10 MB.
    expect(await usage(SAM)).toBe(10 * MB)
    await upload(SAM, path, 2 * MB)
    expect(await finish(SAM, d)).toMatchObject({ size: 2 * MB, mime: 'application/pdf' })
    expect(await usage(SAM)).toBe(2 * MB)
    const rows = await as<{ name: string; status: string }>(SAM, `select name, status from public.documents where id = $1`, [d])
    expect(rows).toEqual([{ name: 'Week 1 slides.pdf', status: 'ready' }])
  })

  it('refuses unsafe types, big files and uploads that were not reserved', async () => {
    await expect(start(SAM, id(), MB, 'text/html', 'page.html')).rejects.toThrow(/cannot be uploaded/)
    await expect(start(SAM, id(), MB, 'image/svg+xml', 'x.svg')).rejects.toThrow(/cannot be uploaded/)
    await expect(start(SAM, id(), 11 * MB)).rejects.toThrow(/10 MB/)
    await expect(start(SAM, id(), MB, 'application/pdf', '../etc/passwd')).rejects.toThrow()
    await expect(upload(SAM, `${SAM}/${id()}`)).rejects.toThrow(/row-level security/)
    await expect(as(SAM, `insert into public.documents (id, user_id, name, mime, size_bytes, path) values ($1, $2, 'x', 'application/pdf', 1, $3)`, [id(), SAM, `${SAM}/x`])).rejects.toThrow(/permission denied/)
  })

  it('keeps to 100 MB per student', async () => {
    // Sam has 2 MB; nine unfinished reservations count as 90 MB.
    for (let i = 0; i < 9; i++) await start(SAM, id(), MB)
    await expect(start(SAM, id(), 9 * MB)).rejects.toThrow(/100 MB/)
    await start(SAM, id(), 8 * MB)
  })

  it("nobody can see, upload into or delete another student's files", async () => {
    const d = id()
    const path = await start(ALEX, d)
    await expect(upload(SAM, path)).rejects.toThrow(/row-level security/)
    await upload(ALEX, path)
    await finish(ALEX, d)
    expect(await as(SAM, `select * from storage.objects where name = $1`, [path])).toEqual([])
    expect(await as(SAM, `select * from public.documents where id = $1`, [d])).toEqual([])
    await as(SAM, `delete from storage.objects where name = $1`, [path])
    expect((await db.query(`select 1 from storage.objects where name = $1`, [path])).rows).toHaveLength(1)
    await expect(finish(SAM, d)).rejects.toThrow(/not found/)
    await expect(as(null, `select * from public.documents`)).rejects.toThrow(/permission denied/)
    await expect(as(null, `select public.start_document_upload($1, 'a', 'application/pdf', 1)`, [id()])).rejects.toThrow(/permission denied/)
  })

  it('students can rename, tag and delete their own files, but not move them', async () => {
    const d = id()
    const path = await start(ALEX, d)
    await upload(ALEX, path)
    await finish(ALEX, d)
    await as(ALEX, `update public.documents set name = 'Renamed.pdf', tags = '{exam}' where id = $1`, [d])
    await expect(as(ALEX, `update public.documents set path = 'x' where id = $1`, [d])).rejects.toThrow(/permission denied/)
    await expect(as(ALEX, `update public.documents set size_bytes = 1 where id = $1`, [d])).rejects.toThrow(/permission denied/)
    await as(ALEX, `delete from storage.objects where name = $1`, [path])
    await as(ALEX, `delete from public.documents where id = $1`, [d])
    expect(await as(ALEX, `select * from public.documents where id = $1`, [d])).toEqual([])
  })
})
