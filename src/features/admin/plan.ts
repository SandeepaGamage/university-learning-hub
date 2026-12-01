import type { ReleaseItem } from '@/content/releaseItems'

export interface PublishedRow {
  key: string
  kind: ReleaseItem['kind']
  unit_id: string
  week_number: number | null
  body: Record<string, unknown>
}

export type ChangeAction = 'add' | 'update' | 'remove'
export interface Plan {
  items: ReleaseItem[]
  counts: Record<string, Record<ChangeAction, number>>
  unchanged: number
}

/** JSON with object keys sorted, so two bodies compare equal whatever order their keys are in. */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`
  if (v && typeof v === 'object')
    return `{${Object.keys(v as object)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`)
      .join(',')}}`
  return JSON.stringify(v)
}

/**
 * Compares the site's content files with what is published and lists only the differences:
 * new items are added, changed ones updated, and published items that no longer exist in the
 * files removed (only for units included in this comparison).
 */
export function planRelease(bundle: ReleaseItem[], published: PublishedRow[], unitIds: string[]): Plan {
  const live = new Map(published.map((p) => [p.key, p]))
  const seen = new Set<string>()
  const items: ReleaseItem[] = []
  let unchanged = 0
  for (const b of bundle) {
    seen.add(b.key)
    const p = live.get(b.key)
    if (!p) items.push({ ...b, action: 'add' })
    else if (stableJson(p.body) !== stableJson(b.body)) items.push({ ...b, action: 'update' })
    else unchanged++
  }
  for (const p of published)
    if (!seen.has(p.key) && unitIds.includes(p.unit_id) && p.kind !== 'unit')
      items.push({ kind: p.kind, key: p.key, unitId: p.unit_id, ...(p.week_number != null && { weekNumber: p.week_number }), action: 'remove' })

  const counts: Plan['counts'] = {}
  for (const i of items) {
    const c = (counts[i.unitId] ??= { add: 0, update: 0, remove: 0 })
    c[i.action!]++
  }
  return { items, counts, unchanged }
}

/** Split into upload-sized parts (each part stays well under request size limits). */
export function chunk<T>(list: T[], maxItems = 150, maxChars = 600_000): T[][] {
  const parts: T[][] = []
  let cur: T[] = []
  let size = 0
  for (const x of list) {
    const s = JSON.stringify(x).length
    if (cur.length && (cur.length >= maxItems || size + s > maxChars)) {
      parts.push(cur)
      cur = []
      size = 0
    }
    cur.push(x)
    size += s
  }
  if (cur.length) parts.push(cur)
  return parts
}
