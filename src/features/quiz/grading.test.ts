import { describe, expect, it } from 'vitest'
import type { Question } from '@/content/schema/questions'
import { isCorrect, optionOrder, parseNum, seeded } from './grading'

const base = { key: 'eco100.x', prompt: 'p', explanation: 'e', source: 'extra' as const, kind: 'concept' as const, difficulty: 'medium' as const }

describe('grading', () => {
  it('reads numbers the way students type them', () => {
    expect(parseNum('$1,250.50')).toBe(1250.5)
    expect(parseNum('−0.8')).toBe(-0.8)
    expect(parseNum('45%')).toBe(45)
    expect(parseNum('')).toBeNaN()
  })

  it('marks calculations with tolerance and the optional minus sign', () => {
    const q: Question = { ...base, type: 'num', answer: -1.5, tolerance: 0.05, absOk: true }
    expect(isCorrect(q, { type: 'text', value: '-1.52' })).toBe(true)
    expect(isCorrect(q, { type: 'text', value: '1.5' })).toBe(true)
    expect(isCorrect(q, { type: 'text', value: '1.6' })).toBe(false)
    expect(isCorrect({ ...q, absOk: undefined }, { type: 'text', value: '1.5' })).toBe(false)
  })

  it('marks choice, true/false, multi-select and matching questions', () => {
    expect(isCorrect({ ...base, type: 'mcq', options: ['a', 'b'], answer: 1 }, { type: 'choice', index: 1 })).toBe(true)
    expect(isCorrect({ ...base, type: 'tf', answer: false }, { type: 'bool', value: true })).toBe(false)
    expect(isCorrect({ ...base, type: 'multi', options: ['a', 'b', 'c'], answers: [0, 2] }, { type: 'choices', indexes: [2, 0] })).toBe(true)
    expect(isCorrect({ ...base, type: 'multi', options: ['a', 'b', 'c'], answers: [0, 2] }, { type: 'choices', indexes: [0] })).toBe(false)
    expect(isCorrect({ ...base, type: 'match', pairs: [{ left: 'a', right: '1' }, { left: 'b', right: '2' }] }, { type: 'pairs', rights: [0, 1] })).toBe(true)
    expect(isCorrect({ ...base, type: 'short', modelAnswer: 'm' }, { type: 'text', value: 'x' })).toBeNull()
  })

  it('shuffles options per attempt but keeps fixed-order questions as written', () => {
    const q: Question = { ...base, type: 'mcq', options: ['a', 'b', 'c', 'd', 'e', 'f'], answer: 0 }
    const order = optionOrder(q, seeded(42))
    expect([...order].sort()).toEqual([0, 1, 2, 3, 4, 5])
    expect(optionOrder(q, seeded(42))).toEqual(order)
    expect(optionOrder({ ...q, fixedOrder: true }, seeded(42))).toEqual([0, 1, 2, 3, 4, 5])
  })
})
