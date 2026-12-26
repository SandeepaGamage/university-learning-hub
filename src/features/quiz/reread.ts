import type { Block } from '@/content/schema/blocks'
import type { Question } from '@/content/schema/questions'
import { blocksToText } from '@/content/blockText'
import { inlineToText } from '@/content/inlineParse'

const words = (s: string) =>
  new Set(
    (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 3).map((w) => w.replace(/(ies|es|s|ing|ed)$/, '')),
  )

/** Boxes that point at the lesson rather than teach it. */
const isSignpost = (b: Block) =>
  b.type === 'heading' || b.type === 'interactive' || (b.type === 'callout' && (b.title === 'In short' || b.title === 'Before you start'))

/**
 * The lesson block most worth rereading after missing a question: the one sharing the most words
 * with the question and its answer, counting rare words more. -1 when nothing in the lesson matches.
 */
export function blockToReread(q: Question, blocks: Block[]): number {
  const answer = q.type === 'mcq' ? q.options[q.answer] : q.type === 'multi' ? q.answers.map((i) => q.options[i]).join(' ') : q.type === 'short' ? q.modelAnswer : ''
  const wanted = words([q.prompt, answer, q.explanation].map(inlineToText).join(' '))
  const found = blocks.map((b) => (isSignpost(b) ? new Set<string>() : words(blocksToText([b]))))
  let best = -1
  let top = 0
  found.forEach((have, i) => {
    let score = 0
    for (const w of wanted) if (have.has(w)) score += 1 / found.filter((f) => f.has(w)).length
    // A long block matches more words by chance, so length counts a little against it.
    score /= Math.sqrt(Math.max(20, have.size))
    if (score > top) {
      top = score
      best = i
    }
  })
  return best
}

const LEVEL = { easy: 0, medium: 1, hard: 2 }
const TYPE = { tf: 0, mcq: 0, match: 1, multi: 1, num: 2, short: 3 }

/** Warm-up questions first, then quiz level; within a level, recognising comes before calculating and writing. */
export const easiestFirst = (qs: Question[]): Question[] => [...qs].sort((a, b) => LEVEL[a.difficulty] - LEVEL[b.difficulty] || TYPE[a.type] - TYPE[b.type])
