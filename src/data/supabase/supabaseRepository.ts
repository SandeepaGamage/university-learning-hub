import type { SupabaseClient } from '@supabase/supabase-js'
import type { Lesson, LessonSummary, Quiz, Unit, Week } from '@/content/schema/structure'
import type { Block } from '@/content/schema/blocks'
import type { ContentRepository, UnitQuestion, WeekMaterials } from '../repository'

/** A row of the published_content view: one published item with its live version. */
export interface PublishedRow {
  item_id: string
  key: string
  kind: 'unit' | 'week' | 'lesson' | 'question' | 'quiz'
  unit_id: string
  week_number: number | null
  version: number
  body: Record<string, unknown>
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const num = (v: unknown, d = 0) => (typeof v === 'number' ? v : d)

export const toUnit = (r: PublishedRow): Unit => ({
  id: r.unit_id,
  code: str(r.body.code),
  slug: str(r.body.slug) || r.unit_id,
  name: str(r.body.name),
  ...(r.body.provider ? { provider: str(r.body.provider) } : {}),
  description: str(r.body.description),
  accent: r.body.accent as Unit['accent'],
  periodLabel: r.body.periodLabel as Unit['periodLabel'],
  displayOrder: num(r.body.displayOrder),
})

export const toWeek = (r: PublishedRow): Week => ({
  id: r.key,
  unitId: r.unit_id,
  number: r.week_number!,
  ...(r.body.label ? { label: str(r.body.label) } : {}),
  title: str(r.body.title),
  shortTitle: str(r.body.shortTitle),
  description: str(r.body.description),
  displayOrder: r.week_number!,
})

export function toLessonSummary(r: PublishedRow, topicTitle: string): LessonSummary {
  return {
    id: r.item_id,
    key: r.key,
    weekId: `${r.unit_id}.w${r.week_number}`,
    topicTitle,
    title: str(r.body.title),
    summary: str(r.body.summary),
    // Lessons sort by week first, then by their order inside the week.
    displayOrder: r.week_number! * 1000 + num(r.body.displayOrder),
  }
}

export const toQuiz = (r: PublishedRow): Quiz => ({
  id: r.key,
  unitId: r.unit_id,
  title: str(r.body.title),
  description: str(r.body.description),
  weekNumbers: Array.isArray(r.body.weekNumbers) ? (r.body.weekNumbers as number[]) : [],
})

const COLUMNS = 'item_id, key, kind, unit_id, week_number, version, body'

/** Reads published content from Supabase. The database's security rules hide drafts. */
export function createSupabaseRepository(client: SupabaseClient): ContentRepository {
  async function rows(filter: { kind: PublishedRow['kind']; unitId?: string }): Promise<PublishedRow[]> {
    let q = client.from('published_content').select(COLUMNS).eq('kind', filter.kind)
    if (filter.unitId) q = q.eq('unit_id', filter.unitId)
    const { data, error } = await q
    if (error) throw new Error(error.message)
    return (data ?? []) as PublishedRow[]
  }
  const weekTitles = async (unitId: string) => new Map((await rows({ kind: 'week', unitId })).map((w) => [w.week_number, str(w.body.topicTitle) || str(w.body.title)]))

  return {
    async listUnits() {
      return (await rows({ kind: 'unit' })).map(toUnit).sort((a, b) => a.displayOrder - b.displayOrder)
    },
    async getUnitBySlug(slug) {
      return (await this.listUnits()).find((u) => u.slug === slug) ?? null
    },
    async listWeeks(unitId) {
      return (await rows({ kind: 'week', unitId })).map(toWeek).sort((a, b) => a.number - b.number)
    },
    async listLessons(unitId) {
      const titles = await weekTitles(unitId)
      return (await rows({ kind: 'lesson', unitId }))
        .map((r) => toLessonSummary(r, titles.get(r.week_number) ?? ''))
        .sort((a, b) => a.displayOrder - b.displayOrder)
    },
    async getLesson(unitId, lessonKey) {
      // Same request as the unit's lesson list, so a unit saved for offline use has every lesson.
      const r = (await rows({ kind: 'lesson', unitId })).find((x) => x.key === lessonKey)
      if (!r) return null
      const titles = await weekTitles(unitId)
      return {
        ...toLessonSummary(r, titles.get(r.week_number) ?? ''),
        version: r.version,
        objectives: Array.isArray(r.body.objectives) ? (r.body.objectives as string[]) : [],
        blocks: (r.body.blocks ?? []) as Block[],
      } satisfies Lesson
    },
    async listFullLessons(unitId) {
      const titles = await weekTitles(unitId)
      return (await rows({ kind: 'lesson', unitId }))
        .map((r) => ({ ...toLessonSummary(r, titles.get(r.week_number) ?? ''), version: r.version, objectives: [], blocks: (r.body.blocks ?? []) as Block[] }))
        .sort((a, b) => a.displayOrder - b.displayOrder)
    },
    async listQuizzes(unitId) {
      return (await rows({ kind: 'quiz', unitId })).map(toQuiz)
    },
    async listWeekMaterials(unitId) {
      return (await rows({ kind: 'week', unitId }))
        .map((r) => ({ ...(r.body as unknown as WeekMaterials), unitId: r.unit_id, number: r.week_number! }))
        .sort((a, b) => a.number - b.number)
    },
    async listQuestions(unitId) {
      return (await rows({ kind: 'question', unitId })).map((r) => ({ ...(r.body as unknown as UnitQuestion), key: r.key, week: r.week_number! }))
    },
  }
}
