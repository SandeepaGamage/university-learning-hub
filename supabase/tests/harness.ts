/** Shared setup for database tests: every migration in an in-memory Postgres with Supabase's roles. */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const dir = join(__dirname, '..')
export const ADMIN = '00000000-0000-4000-8000-00000000000a'
export const STUDENT = '00000000-0000-4000-8000-00000000000b'

export async function createDb() {
  const db = new PGlite()
  await db.exec(readFileSync(join(dir, 'tests/supabase-stub.sql'), 'utf8'))
  for (const f of readdirSync(join(dir, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, 'migrations', f), 'utf8'))
  for (const [uid, name] of [[ADMIN, 'Admin'], [STUDENT, 'Sam']])
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [uid, `${name}@example.com`, JSON.stringify({ display_name: name })])
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [ADMIN])

  /** Run SQL as an API role and signed-in user, the way Supabase would for a browser request. */
  async function as<T = Record<string, unknown>>(role: 'anon' | 'authenticated' | 'service_role', uid: string | null, sql: string, params: unknown[] = []) {
    await db.exec(`set role ${role}`)
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? ''])
    try {
      return (await db.query<T>(sql, params)).rows
    } finally {
      await db.exec('reset role')
    }
  }
  return { db, as }
}
