// @vitest-environment node
/** Account settings: private profile pictures, a copy of your data, and deleting your own account. */
import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const dir = join(__dirname, '..')
const ADMIN = '00000000-0000-4000-8000-00000000000a'
const SAM = '00000000-0000-4000-8000-00000000000b'
const ALEX = '00000000-0000-4000-8000-00000000000c'
const JO = '00000000-0000-4000-8000-00000000000d'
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
const putAvatar = (uid: string, name: string) => as(uid, `insert into storage.objects (bucket_id, name, owner, metadata) values ('avatars', $1, $2, '{"size": 1000, "mimetype": "image/webp"}')`, [name, uid])
const count = async (sql: string, params: unknown[] = []) => Number((await db.query<{ n: string }>(sql, params)).rows[0].n)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[ADMIN, 'Admin'], [SAM, 'Sam'], [ALEX, 'Alex'], [JO, 'Jo']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [uid, `${name}@example.com`])
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [ADMIN])
}, 60_000)

describe('profile pictures', () => {
  it('can be uploaded only into your own folder, with a safe name, and seen only by you', async () => {
    const name = `${SAM}/avatar-1700000000000.webp`
    await putAvatar(SAM, name)
    await as(SAM, `update public.profiles set avatar_path = $1 where id = $2`, [name, SAM])
    expect(await as(SAM, `select avatar_path from public.profiles where id = $1`, [SAM])).toEqual([{ avatar_path: name }])

    await expect(putAvatar(SAM, `${ALEX}/avatar-1.webp`)).rejects.toThrow(/row-level security/)
    await expect(putAvatar(SAM, `${SAM}/page.html`)).rejects.toThrow(/row-level security/)
    await expect(putAvatar(SAM, `${SAM}/avatar-1.svg`)).rejects.toThrow(/row-level security/)
    // The profile can only point at a picture in the owner's own folder.
    await expect(as(SAM, `update public.profiles set avatar_path = $1 where id = $2`, [`${ALEX}/avatar-1.webp`, SAM])).rejects.toThrow(/check constraint/)
    // Nobody else can see or delete it.
    expect(await as(ALEX, `select name from storage.objects where bucket_id = 'avatars'`)).toEqual([])
    await as(ALEX, `delete from storage.objects where bucket_id = 'avatars'`)
    expect(await count(`select count(*) as n from storage.objects where name = $1`, [name])).toBe(1)
    expect(await as(null, `select name from storage.objects where bucket_id = 'avatars'`)).toEqual([])
  })

  it('keeps at most 3 pictures in the folder', async () => {
    await putAvatar(ALEX, `${ALEX}/avatar-1.png`)
    await putAvatar(ALEX, `${ALEX}/avatar-2.png`)
    await putAvatar(ALEX, `${ALEX}/avatar-3.jpg`)
    await expect(putAvatar(ALEX, `${ALEX}/avatar-4.png`)).rejects.toThrow(/row-level security/)
    await as(ALEX, `delete from storage.objects where name = $1`, [`${ALEX}/avatar-1.png`])
    await putAvatar(ALEX, `${ALEX}/avatar-4.png`)
  })
})

describe('download my data', () => {
  it('returns only your own rows, without other people in it', async () => {
    await as(SAM, `select public.apply_progress_ops($1::jsonb)`, [JSON.stringify([{ id: 'o1', at: new Date().toISOString(), type: 'bookmark', key: 'k1', on: true }])]).catch(() => null)
    await db.query(`insert into public.saved_links (id, user_id, url, title) values (gen_random_uuid(), $1, 'https://example.org', 'Sam link'), (gen_random_uuid(), $2, 'https://example.com', 'Alex link')`, [SAM, ALEX])
    const [{ d }] = await as<{ d: Record<string, unknown[]> & { profile: { display_name: string } } }>(SAM, `select public.my_data_export() as d`)
    expect(d.saved_links).toHaveLength(1)
    expect(d.saved_links[0]).toMatchObject({ title: 'Sam link' })
    expect(d.saved_links[0]).not.toHaveProperty('user_id')
    expect(Object.keys(d)).toEqual(expect.arrayContaining(['notes', 'quiz_attempts', 'card_reviews', 'documents', 'profile']))
    await expect(as(null, `select public.my_data_export()`)).rejects.toThrow(/permission denied/)
  })
})

describe('deleting your account', () => {
  it('is refused while files are left, then removes the login and all study data', async () => {
    await db.query(`insert into public.notes (id, user_id, title, body) values (gen_random_uuid(), $1, 'Week 1', 'Demand')`, [JO])
    await putAvatar(JO, `${JO}/avatar-5.webp`)
    await expect(as(JO, `select public.delete_my_account()`)).rejects.toThrow(/files must be deleted first/)
    await as(JO, `delete from storage.objects where bucket_id = 'avatars'`)

    await as(JO, `select public.delete_my_account()`)
    expect(await count(`select count(*) as n from auth.users where id = $1`, [JO])).toBe(0)
    expect(await count(`select count(*) as n from public.profiles where id = $1`, [JO])).toBe(0)
    expect(await count(`select count(*) as n from public.notes where user_id = $1`, [JO])).toBe(0)
    // Nobody else was touched.
    expect(await count(`select count(*) as n from public.profiles`)).toBe(3)
  })

  it('cannot be used by admins or by visitors who are not signed in', async () => {
    await expect(as(ADMIN, `select public.delete_my_account()`)).rejects.toThrow(/Admin accounts/)
    await expect(as(null, `select public.delete_my_account()`)).rejects.toThrow(/permission denied/)
    expect(await count(`select count(*) as n from auth.users where id = $1`, [ADMIN])).toBe(1)
  })
})
