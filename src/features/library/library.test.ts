import { libraryItems, matches, resolveRefs, safeUrl } from './library'
import { emptyProgress } from '@/features/progress/store'
import type { UnitPlanData } from '@/features/planner/usePlannerData'

const unit = {
  unit: { id: 'eco100', code: 'ECO100', slug: 'eco100', periodLabel: 'Topic' },
  weeks: [{ number: 1, shortTitle: 'Intro' }],
  quizzes: [],
  lessons: [{ key: 'eco100.w1.a', unit: 'eco100', week: 1, title: 'Scarcity', order: 1, done: false }],
  questions: new Map(),
  questionMeta: [{ key: 'eco100.t1-w1', week: 1, kind: 'concept', prompt: 'What is scarcity?' }],
} as unknown as UnitPlanData

describe('library', () => {
  it('gathers saved lessons and questions, mistakes, notes and links, newest first', () => {
    const s = emptyProgress()
    s.bookmarks = { 'eco100.w1.a': 10, 'eco100.t1-w1': 20, 'gone.key': 30 }
    s.mistakes = { 'eco100.t1-w1': 5 }
    s.notes = { n1: { unit: 'eco100', lesson: 'eco100.w1.a', title: 'Tip', body: 'Define it first', tags: ['exam'], pinned: false, createdAt: 1, editedAt: 40 } }
    s.links = { k1: { unit: null, url: 'https://example.org/a', title: 'Reading', note: '', tags: [], createdAt: 1, editedAt: 50 } }
    const items = libraryItems(s, [unit])
    expect(items.map((i) => [i.kind, i.ref])).toEqual([
      ['link', 'link:k1'],
      ['note', 'note:n1'],
      ['question', 'question:eco100.t1-w1'],
      ['lesson', 'lesson:eco100.w1.a'],
      ['mistake', 'question:eco100.t1-w1'],
    ])
    expect(items.find((i) => i.kind === 'note')).toMatchObject({ week: 1, unitCode: 'ECO100', to: '/notes?note=n1' })
    expect(items.find((i) => i.kind === 'link')).toMatchObject({ external: true, detail: 'example.org' })
    expect(items.filter((i) => matches(i, 'define', null)).map((i) => i.kind)).toEqual(['note'])
    expect(items.filter((i) => matches(i, '', 'eco100')).length).toBe(4)
  })

  it('collections show their items and mark deleted ones', () => {
    const s = emptyProgress()
    s.bookmarks = { 'eco100.t1-w1': 1 }
    s.mistakes = { 'eco100.t1-w1': 2 }
    const r = resolveRefs(['question:eco100.t1-w1', 'note:gone'], libraryItems(s, [unit]))
    expect(r[0]).toMatchObject({ kind: 'question' })
    expect(r[1]).toEqual({ ref: 'note:gone', missing: true })
  })

  it('only keeps ordinary web addresses', () => {
    expect(safeUrl(' https://example.org/x ')).toBe('https://example.org/x')
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(safeUrl('example.org')).toBeNull()
  })
})
