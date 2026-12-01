import type { SupabaseClient } from '@supabase/supabase-js'
import { releaseItemsForUnit, type ReleaseItem } from '@/content/releaseItems'
import { bundledUnitFiles, bundledUnitIds } from '@/data/local/contentRepository'
import { chunk, planRelease, type Plan, type PublishedRow } from './plan'

export type ReleaseStatus = 'draft' | 'in_review' | 'changes_requested' | 'published' | 'rejected' | 'failed'

export interface Release {
  id: string
  unit_id: string | null
  title: string
  description: string
  revision: number
  status: ReleaseStatus
  counts: Record<string, unknown>
  created_by: string
  created_at: string
  submitted_at: string | null
  reviewed_at: string | null
  published_at: string | null
  failure_reason: string | null
}

export interface Change {
  item_key: string
  kind: ReleaseItem['kind']
  unit_id: string
  week_number: number | null
  action: 'add' | 'update' | 'remove'
  change_size: 'minor' | 'major' | null
  new_version: number | null
  new_body: Record<string, unknown> | null
  old_version: number | null
  old_body: Record<string, unknown> | null
}

export interface Note {
  id: string
  body: string
  created_at: string
  item_id: string | null
  content_items: { key: string } | null
}

export interface AuditEntry {
  id: number
  at: string
  actor_label: string
  action: string
  details: Record<string, unknown>
}

const must = <T,>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}

/** Everything the admin screen does, through the signed-in admin's own account. */
export function adminApi(db: SupabaseClient) {
  return {
    async releases(): Promise<Release[]> {
      return must(await db.from('content_releases').select('*').order('created_at', { ascending: false }).limit(100))
    },
    async release(id: string): Promise<Release> {
      return must(await db.from('content_releases').select('*').eq('id', id).single())
    },
    async changes(id: string): Promise<Change[]> {
      return must(await db.rpc('release_changes', { p_release: id }))
    },
    async notes(id: string): Promise<Note[]> {
      const rows = must<(Omit<Note, 'content_items'> & { content_items: { key: string } | { key: string }[] | null })[]>(
        await db.from('review_notes').select('id, body, created_at, item_id, content_items(key)').eq('release_id', id).order('created_at'),
      )
      return rows.map((n) => ({ ...n, content_items: Array.isArray(n.content_items) ? (n.content_items[0] ?? null) : n.content_items }))
    },
    async audit(id: string): Promise<AuditEntry[]> {
      return must(await db.from('audit_log').select('id, at, actor_label, action, details').eq('release_id', id).order('at'))
    },
    async publish(id: string): Promise<{ ok: boolean; error?: string; added?: number; updated?: number; removed?: number }> {
      return must(await db.rpc('publish_release', { p_release: id }))
    },
    async requestChanges(id: string, note: string) {
      must(await db.rpc('request_release_changes', { p_release: id, p_note: note }))
    },
    async reject(id: string, note: string) {
      must(await db.rpc('reject_release', { p_release: id, p_note: note || null }))
    },
    async abandon(id: string) {
      must(await db.rpc('abandon_draft_release', { p_release: id }))
    },
    async addNote(id: string, body: string, itemKey?: string) {
      must(await db.rpc('add_review_note', { p_release: id, p_body: body, p_item_key: itemKey ?? null }))
    },

    /** What is live now, read in pages (lesson bodies are large). */
    async published(): Promise<PublishedRow[]> {
      const rows: PublishedRow[] = []
      for (let from = 0; ; from += 500) {
        const page = must<PublishedRow[]>(await db.from('published_content').select('key, kind, unit_id, week_number, body').order('key').range(from, from + 499))
        rows.push(...page)
        if (page.length < 500) return rows
      }
    },

    /** Compare the site's content files with what is live. */
    async plan(unitIds = bundledUnitIds()): Promise<Plan> {
      const bundle: ReleaseItem[] = []
      for (const id of unitIds) {
        const f = await bundledUnitFiles(id)
        if (f) bundle.push(...releaseItemsForUnit(f.unit, f.weeks, f.questions))
      }
      return planRelease(bundle, await this.published(), unitIds)
    },

    /** Upload a plan as one draft release (in parts) and send it for review. Never publishes. */
    async stage(plan: Plan, title: string, description: string, onProgress?: (done: number, total: number) => void): Promise<string> {
      const parts = chunk(plan.items)
      let releaseId: string | null = null
      let done = 0
      const units = Object.keys(plan.counts)
      try {
        for (const [i, items] of parts.entries()) {
          releaseId = must<string>(
            await db.rpc('admin_stage_release', {
              p: { releaseId, title, description, unitId: units.length === 1 ? units[0] : null, counts: plan.counts, items, submit: i === parts.length - 1 },
            }),
          )
          done += items.length
          onProgress?.(done, plan.items.length)
        }
      } catch (e) {
        // Leave nothing half-finished in the review list.
        if (releaseId) await db.rpc('abandon_draft_release', { p_release: releaseId })
        throw e
      }
      return releaseId!
    },
  }
}
