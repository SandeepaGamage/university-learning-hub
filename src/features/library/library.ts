import { periodNameOf } from '@/content/period'
import type { LibraryRef, ProgressState } from '@/features/progress/store'
import type { UnitPlanData } from '@/features/planner/usePlannerData'
import { ALLOWED_TYPES, formatBytes, type StudyDocument } from './documents'

/**
 * My Resources: everything the student has kept, gathered from where it already lives (notes,
 * bookmarks, saved links, mistakes). Nothing is copied; collections only hold references.
 */
export type LibKind = 'lesson' | 'question' | 'note' | 'link' | 'mistake' | 'doc'
export interface LibItem {
  ref: LibraryRef
  kind: LibKind
  title: string
  detail: string
  unit: string | null
  unitCode: string | null
  week: number | null
  /** A page inside the hub, or a web address for saved links. */
  to: string
  external: boolean
  at: number
  tags: string[]
}

export const KIND_LABEL: Record<LibKind, string> = { lesson: 'Lesson', question: 'Question', note: 'Note', link: 'Link', mistake: 'Mistake', doc: 'File' }

/** Anything that is not an ordinary web page address is refused. */
export function safeUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim())
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

interface Index {
  lessons: Map<string, { unit: UnitPlanData; week: number; title: string }>
  questions: Map<string, { unit: UnitPlanData; week: number; prompt: string }>
}
export function indexContent(units: UnitPlanData[]): Index {
  const lessons: Index['lessons'] = new Map()
  const questions: Index['questions'] = new Map()
  for (const u of units) {
    for (const l of u.lessons) lessons.set(l.key, { unit: u, week: l.week, title: l.title })
    for (const q of u.questionMeta) questions.set(q.key, { unit: u, week: q.week, prompt: q.prompt })
  }
  return { lessons, questions }
}

const short = (s: string, n = 140) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

/** Every item in the library, newest first. Bookmarks of content that no longer exists are left out. */
export function libraryItems(s: ProgressState, units: UnitPlanData[], idx = indexContent(units), docs: StudyDocument[] = []): LibItem[] {
  const out: LibItem[] = []
  const unitOf = (id: string | null) => units.find((u) => u.unit.id === id) ?? null
  for (const [key, at] of Object.entries(s.bookmarks)) {
    const l = idx.lessons.get(key)
    if (l) {
      out.push({ ref: `lesson:${key}`, kind: 'lesson', title: l.title, detail: periodNameOf(l.unit.unit, l.unit.weeks, l.week), unit: l.unit.unit.id, unitCode: l.unit.unit.code, week: l.week, to: `/units/${l.unit.unit.slug}/lessons/${key}`, external: false, at, tags: [] })
      continue
    }
    const q = idx.questions.get(key)
    if (q) out.push({ ref: `question:${key}`, kind: 'question', title: short(q.prompt), detail: `${periodNameOf(q.unit.unit, q.unit.weeks, q.week)} question`, unit: q.unit.unit.id, unitCode: q.unit.unit.code, week: q.week, to: questionLink(q.unit, key), external: false, at, tags: [] })
  }
  for (const [key, at] of Object.entries(s.mistakes)) {
    const q = idx.questions.get(key)
    if (q) out.push({ ref: `question:${key}`, kind: 'mistake', title: short(q.prompt), detail: `${periodNameOf(q.unit.unit, q.unit.weeks, q.week)} · answered wrong last time`, unit: q.unit.unit.id, unitCode: q.unit.unit.code, week: q.week, to: questionLink(q.unit, key), external: false, at, tags: [] })
  }
  for (const [id, n] of Object.entries(s.notes)) {
    const l = n.lesson ? idx.lessons.get(n.lesson) : undefined
    const u = l?.unit ?? unitOf(n.unit)
    out.push({
      ref: `note:${id}`,
      kind: 'note',
      title: n.title,
      detail: short(n.body.replace(/\s+/g, ' ')) || (l ? `On ${l.title}` : 'Note'),
      unit: u?.unit.id ?? n.unit,
      unitCode: u?.unit.code ?? null,
      week: l?.week ?? null,
      to: `/notes?note=${id}`,
      external: false,
      at: n.editedAt,
      tags: n.tags,
    })
  }
  for (const [id, k] of Object.entries(s.links)) {
    const u = unitOf(k.unit)
    out.push({ ref: `link:${id}`, kind: 'link', title: k.title, detail: k.note ? short(k.note) : hostOf(k.url), unit: k.unit, unitCode: u?.unit.code ?? null, week: null, to: k.url, external: true, at: k.editedAt, tags: k.tags })
  }
  for (const d of docs) {
    const u = unitOf(d.unit)
    out.push({ ref: `doc:${d.id}`, kind: 'doc', title: d.name, detail: d.note ? short(d.note) : `${ALLOWED_TYPES[d.mime] ?? 'File'} · ${formatBytes(d.size)}`, unit: d.unit, unitCode: u?.unit.code ?? null, week: null, to: `/library?tab=files&doc=${d.id}`, external: false, at: d.createdAt, tags: d.tags })
  }
  return out.sort((a, b) => b.at - a.at)
}

export const questionLink = (u: UnitPlanData, key: string) => `/units/${u.unit.slug}/practice?keys=${key}&mode=search`

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** The items a collection points at, in its order. A reference to something deleted is shown as missing. */
export function resolveRefs(refs: LibraryRef[], items: LibItem[]): (LibItem | { ref: LibraryRef; missing: true })[] {
  const byRef = new Map<string, LibItem>()
  // A question that is both saved and a mistake shows once, as saved.
  for (const i of items) if (!byRef.has(i.ref) || i.kind !== 'mistake') byRef.set(i.ref, i)
  return refs.map((r) => byRef.get(r) ?? { ref: r, missing: true as const })
}

export function matches(i: LibItem, query: string, unit: string | null): boolean {
  if (unit && i.unit !== unit) return false
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [i.title, i.detail, i.unitCode ?? '', ...i.tags].join(' ').toLowerCase().includes(q)
}
