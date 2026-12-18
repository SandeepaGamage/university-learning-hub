import { describe, expect, it } from 'vitest'
import type { Quiz, Week } from '@/content/schema/structure'
import { buildPath, pathOffset } from './learningPath'

const week = (n: number) => ({ id: `u.w${n}`, number: n, title: `Week ${n}`, shortTitle: `W${n}` }) as unknown as Week
const quiz = (id: string, weekNumbers: number[]) => ({ id, title: id, weekNumbers }) as unknown as Quiz

describe('buildPath', () => {
  it('puts each quiz right after the last week it covers', () => {
    const steps = buildPath([week(3), week(1), week(2), week(4), week(5)], [quiz('q1', [1, 2]), quiz('q2', [3, 4, 5])])
    expect(steps.map((s) => (s.kind === 'week' ? `w${s.week.number}` : s.label))).toEqual(['w1', 'w2', 'Q1', 'w3', 'w4', 'w5', 'Q2'])
  })

  it('handles cumulative quizzes and quizzes past the last week', () => {
    const steps = buildPath([week(1), week(2)], [quiz('a', [1, 2]), quiz('b', [1, 2, 3])])
    expect(steps.map((s) => (s.kind === 'week' ? `w${s.week.number}` : s.label))).toEqual(['w1', 'w2', 'Q1', 'Q2'])
  })

  it('winds back and forth', () => {
    expect([0, 1, 2, 3, 4, 5].map(pathOffset)).toEqual([0, 1, 2, 1, 0, 1])
  })
})
