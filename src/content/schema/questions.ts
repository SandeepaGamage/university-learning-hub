import { z } from 'zod'
import { Inline } from './blocks'

/** Where a question came from. Generated questions are never presented as real university questions. */
export const QUESTION_SOURCES = ['workshop', 'lecture', 'extra'] as const
export const SOURCE_LABEL: Record<(typeof QUESTION_SOURCES)[number], string> = {
  workshop: 'From your tutorial / activity sheet',
  lecture: 'Based on a lecture example (worded by Claude)',
  extra: 'Extra practice (written by Claude)',
}

const base = {
  key: z.string().regex(/^[a-z0-9]+\.[a-z0-9-]+$/, 'Question keys are unit-prefixed, e.g. "eco100.t2-w1"'),
  prompt: Inline,
  explanation: Inline,
  source: z.enum(QUESTION_SOURCES),
  sourceRef: z.string().optional(),
  kind: z.enum(['concept', 'application', 'scenario', 'calculation']),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  reviseLessonKey: z.string().optional(),
  /** Week this question belongs to (questions are stored per week). */
  week: z.number().int().positive().optional(),
  /** The id the question had on the original study site, kept so old references can be traced. */
  legacyId: z.string().optional(),
  /** A caution shown with the question, e.g. "the slide's own answer key differs; see explanation". */
  note: Inline.optional(),
}

const options = z.array(Inline).min(2).max(8)

export const QuestionSchema = z.discriminatedUnion('type', [
  z
    .object({
      ...base,
      type: z.literal('mcq'),
      options,
      answer: z.number().int().nonnegative(),
      /** Why each option is wrong (null for the correct one). */
      whyWrong: z.array(Inline.nullable()).optional(),
      /** Keep options in written order (e.g. "All of the above"). Otherwise they are shuffled per attempt. */
      fixedOrder: z.boolean().optional(),
    })
    .strict(),
  z
    .object({ ...base, type: z.literal('multi'), options, answers: z.array(z.number().int().nonnegative()).min(1), fixedOrder: z.boolean().optional() })
    .strict(),
  z.object({ ...base, type: z.literal('tf'), answer: z.boolean() }).strict(),
  z
    .object({
      ...base,
      type: z.literal('num'),
      answer: z.number(),
      tolerance: z.number().nonnegative().default(0),
      /** Accept the absolute value too (e.g. elasticity given without the minus sign). */
      absOk: z.boolean().optional(),
      unit: z.string().optional(),
      steps: z.array(Inline).optional(),
    })
    .strict(),
  z
    .object({
      ...base,
      type: z.literal('short'),
      /** A model answer. Line breaks are kept when shown. */
      modelAnswer: Inline,
      /** The points a marker would look for, used as a self-marking checklist. */
      keyPoints: z.array(Inline).optional(),
    })
    .strict(),
  z
    .object({ ...base, type: z.literal('match'), pairs: z.array(z.object({ left: Inline, right: Inline }).strict()).min(2) })
    .strict(),
]).superRefine((q, ctx) => {
  if (q.type === 'mcq') {
    if (q.answer >= q.options.length) ctx.addIssue({ code: 'custom', path: ['answer'], message: 'answer must point at an existing option' })
    if (q.whyWrong && q.whyWrong.length !== q.options.length) ctx.addIssue({ code: 'custom', path: ['whyWrong'], message: 'whyWrong needs one entry per option' })
  }
  if (q.type === 'multi' && q.answers.some((a) => a >= q.options.length)) ctx.addIssue({ code: 'custom', path: ['answers'], message: 'answers must point at existing options' })
})

export type Question = z.infer<typeof QuestionSchema>
