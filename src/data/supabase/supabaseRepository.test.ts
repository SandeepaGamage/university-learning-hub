import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseRepository, type PublishedRow } from './supabaseRepository'

const rows: PublishedRow[] = [
  { item_id: 'u', key: 'eco100', kind: 'unit', unit_id: 'eco100', week_number: null, version: 1, body: { code: 'ECO100', name: 'Economics', accent: 'indigo', periodLabel: 'Topic', displayOrder: 1, description: 'd' } },
  { item_id: 'w2', key: 'eco100.w2', kind: 'week', unit_id: 'eco100', week_number: 2, version: 1, body: { title: 'Demand', shortTitle: 'Demand', description: '', topicTitle: 'Topic 2: Demand' } },
  { item_id: 'w1', key: 'eco100.w1', kind: 'week', unit_id: 'eco100', week_number: 1, version: 1, body: { title: 'Intro', shortTitle: 'Intro', description: '' } },
  { item_id: 'l2', key: 'eco100.w2.curve', kind: 'lesson', unit_id: 'eco100', week_number: 2, version: 3, body: { title: 'The curve', summary: 's', displayOrder: 1, blocks: [{ type: 'paragraph', text: 'Hi' }] } },
  { item_id: 'l1', key: 'eco100.w1.scarcity', kind: 'lesson', unit_id: 'eco100', week_number: 1, version: 1, body: { title: 'Scarcity', summary: '', displayOrder: 2, blocks: [] } },
  { item_id: 'q', key: 'eco100.q1', kind: 'quiz', unit_id: 'eco100', week_number: null, version: 1, body: { title: 'Quiz 1', description: 'Topics 1-2', weekNumbers: [1, 2] } },
]

/** A tiny stand-in for the Supabase query builder: filters the rows above. */
function fakeClient(): SupabaseClient {
  return {
    from: () => ({
      select() {
        const filters: [string, unknown][] = []
        const builder = {
          eq(col: string, val: unknown) {
            filters.push([col, val])
            return builder
          },
          then(resolve: (v: { data: PublishedRow[]; error: null }) => void) {
            resolve({ data: rows.filter((r) => filters.every(([c, v]) => (r as unknown as Record<string, unknown>)[c] === v)), error: null })
          },
        }
        return builder
      },
    }),
  } as unknown as SupabaseClient
}

describe('Supabase content repository', () => {
  const repo = createSupabaseRepository(fakeClient())

  it('maps units, weeks and quizzes', async () => {
    expect((await repo.listUnits())[0]).toMatchObject({ id: 'eco100', code: 'ECO100', slug: 'eco100', periodLabel: 'Topic' })
    expect((await repo.getUnitBySlug('eco100'))?.name).toBe('Economics')
    expect((await repo.listWeeks('eco100')).map((w) => w.id)).toEqual(['eco100.w1', 'eco100.w2'])
    expect(await repo.listQuizzes('eco100')).toEqual([{ id: 'eco100.q1', unitId: 'eco100', title: 'Quiz 1', description: 'Topics 1-2', weekNumbers: [1, 2] }])
  })

  it('orders lessons by week, then by their place in the week', async () => {
    const lessons = await repo.listLessons('eco100')
    expect(lessons.map((l) => l.key)).toEqual(['eco100.w1.scarcity', 'eco100.w2.curve'])
    expect(lessons[1]).toMatchObject({ weekId: 'eco100.w2', topicTitle: 'Topic 2: Demand' })
  })

  it('loads a lesson with its live version and blocks', async () => {
    const lesson = await repo.getLesson('eco100', 'eco100.w2.curve')
    expect(lesson).toMatchObject({ version: 3, title: 'The curve', blocks: [{ type: 'paragraph', text: 'Hi' }] })
    expect(await repo.getLesson('eco100', 'eco100.w9.none')).toBeNull()
  })
})
