import { z } from 'zod'
import { Inline } from '@/content/schema/blocks'

export const PredictProps = z
  .object({
    question: Inline,
    options: z.array(z.object({ text: Inline, correct: z.boolean().optional(), feedback: Inline }).strict()).min(2).max(5),
  })
  .strict()
  .refine((p) => p.options.filter((o) => o.correct).length === 1, { message: 'exactly one option must be correct', path: ['options'] })

export type PredictProps = z.infer<typeof PredictProps>
