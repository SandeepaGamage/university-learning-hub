import { chunk, planRelease, stableJson } from './plan'
import type { ReleaseItem } from '@/content/releaseItems'

const item = (key: string, body: object, kind: ReleaseItem['kind'] = 'lesson'): ReleaseItem => ({ kind, key, unitId: 'eco100', weekNumber: 1, body: body as Record<string, unknown> })

describe('planning a release from the content files', () => {
  it('key order does not count as a change', () => {
    expect(stableJson({ a: 1, b: [{ y: 2, x: 1 }] })).toBe(stableJson({ b: [{ x: 1, y: 2 }], a: 1 }))
  })

  it('adds new items, updates changed ones, removes deleted ones, and skips the rest', () => {
    const bundle = [item('eco100.w1.a', { t: 1 }), item('eco100.w1.b', { t: 2 }), item('eco100.w1.new', { t: 3 })]
    const published = [
      { key: 'eco100.w1.a', kind: 'lesson' as const, unit_id: 'eco100', week_number: 1, body: { t: 1 } },
      { key: 'eco100.w1.b', kind: 'lesson' as const, unit_id: 'eco100', week_number: 1, body: { t: 'old' } },
      { key: 'eco100.w1.gone', kind: 'lesson' as const, unit_id: 'eco100', week_number: 1, body: {} },
      { key: 'acc100.w1.other', kind: 'lesson' as const, unit_id: 'acc100', week_number: 1, body: {} },
    ]
    const plan = planRelease(bundle, published, ['eco100'])
    expect(plan.items.map((i) => [i.key, i.action])).toEqual([
      ['eco100.w1.b', 'update'],
      ['eco100.w1.new', 'add'],
      ['eco100.w1.gone', 'remove'],
    ])
    expect(plan.items.find((i) => i.action === 'remove')).not.toHaveProperty('body')
    expect(plan.counts).toEqual({ eco100: { add: 1, update: 1, remove: 1 } })
    expect(plan.unchanged).toBe(1)
  })

  it('splits large uploads into parts', () => {
    const parts = chunk(Array.from({ length: 400 }, (_, i) => ({ i })), 150)
    expect(parts.map((p) => p.length)).toEqual([150, 150, 100])
  })
})
