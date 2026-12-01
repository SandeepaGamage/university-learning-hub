// @vitest-environment node
/** A sweep over the whole database: rules that must hold for every table, function and bucket, including ones added later. */
import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { createDb } from './harness'

/** Shared course content and the admin review tables: the only places a rule may not depend on who is signed in. */
const CONTENT = ['audit_log', 'content_items', 'content_releases', 'content_versions', 'release_items', 'review_notes']
let db: PGlite
const rows = async <T = Record<string, unknown>>(sql: string) => (await db.query<T>(sql)).rows

beforeAll(async () => {
  db = (await createDb()).db
}, 60_000)

describe('database security sweep', () => {
  it('has row level security switched on for every table', async () => {
    expect(await rows(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`)).toEqual([])
  })

  it('gives visitors who are not signed in no access to any table or function', async () => {
    expect(await rows(`select table_name, privilege_type from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon'`)).toEqual([])
    expect(await rows(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')`)).toEqual([])
  })

  it('pins the search path of every function that runs with raised rights', async () => {
    expect(await rows(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) x where x like 'search_path=%')`)).toEqual([])
  })

  it('ties every rule on student tables to the signed-in student', async () => {
    const loose = await rows<{ tablename: string; policyname: string }>(`select tablename, policyname from pg_policies where schemaname = 'public' and coalesce(qual, '') || coalesce(with_check, '') not like '%auth.uid()%'`)
    expect(loose.filter((p) => !CONTENT.includes(p.tablename))).toEqual([])
  })

  it('lets students write to their own tables only through rules or checked functions', async () => {
    // Every insert/update/delete grant to signed-in users must sit on a table whose matching rule checks auth.uid().
    const grants = await rows<{ table_name: string; privilege_type: string }>(`select table_name, privilege_type from information_schema.role_table_grants where table_schema = 'public' and grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE', 'DELETE')`)
    const policies = await rows<{ tablename: string; cmd: string }>(`select tablename, cmd from pg_policies where schemaname = 'public' and 'authenticated' = any(roles)`)
    const covered = (t: string, cmd: string) => policies.some((p) => p.tablename === t && (p.cmd === cmd || p.cmd === 'ALL'))
    expect(grants.filter((g) => !covered(g.table_name, g.privilege_type)).map((g) => `${g.table_name} ${g.privilege_type}`)).toEqual([])
    expect(grants.map((g) => g.table_name).filter((t) => CONTENT.includes(t))).toEqual([])
  })

  it('keeps every storage bucket private, with rules limited to the student’s own folder', async () => {
    expect(await rows(`select id from storage.buckets where public`)).toEqual([])
    const loose = await rows(`select policyname from pg_policies where schemaname = 'storage' and coalesce(qual, '') || coalesce(with_check, '') not like '%auth.uid()%'`)
    expect(loose).toEqual([])
  })
})
