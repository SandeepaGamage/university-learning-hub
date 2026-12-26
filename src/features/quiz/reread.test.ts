import { describe, expect, it } from 'vitest'
import type { Block } from '@/content/schema/blocks'
import type { Question } from '@/content/schema/questions'
import { blockToReread, easiestFirst } from './reread'

const q = (over: Partial<Question>) => ({ key: 'x', type: 'tf', prompt: '', explanation: '', answer: true, source: 'extra', kind: 'concept', difficulty: 'easy', ...over }) as Question

describe('what to reread after a missed question', () => {
  const blocks: Block[] = [
    { type: 'paragraph', text: 'A surplus happens when the price is too high.' },
    { type: 'paragraph', text: 'A shortage happens when the price is too low and buyers queue.' },
    { type: 'callout', variant: 'tip', title: 'In short', blocks: [{ type: 'paragraph', text: 'Shortage: price too low, buyers queue.' }] },
  ]

  it('picks the part that teaches the answer, not the summary box', () => {
    expect(blockToReread(q({ prompt: 'Buyers queue because of a shortage.' }), blocks)).toBe(1)
  })

  it('says so when nothing matches', () => {
    expect(blockToReread(q({ prompt: 'Photosynthesis' }), blocks)).toBe(-1)
  })

  it('puts warm-up questions first', () => {
    const list = [q({ key: 'hard', difficulty: 'hard' }), q({ key: 'write', type: 'short', modelAnswer: 'a' } as Partial<Question>), q({ key: 'warm' }), q({ key: 'mid', difficulty: 'medium' })]
    expect(easiestFirst(list).map((x) => x.key)).toEqual(['warm', 'write', 'mid', 'hard'])
  })
})
