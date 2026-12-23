import { z } from 'zod'
import { ACCENT_NAMES, type AccentName } from '@/design/accents'
import { BlocksSchema, Inline } from './blocks'
import { QuestionSchema } from './questions'

/**
 * Shapes of the JSON files under content/<unit>/. These are what Claude drafts and what a content
 * release uploads; the database stores the same shapes row by row.
 */

const cardKey = z.string().regex(/^[a-z0-9]+\.w\d+\.(card|term)-[a-z0-9-]+$/, 'Card keys look like "eco100.w2.card-3"')
const lessonKey = z.string().regex(/^[a-z0-9]+\.w\d+\.[a-z0-9-]+$/, 'Lesson keys look like "eco100.w2.elasticity"')

export const UnitFileSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+$/),
    code: z.string().regex(/^[A-Z]{2,5}\d{2,4}$/),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(1),
    provider: z.string().optional(),
    description: z.string(),
    accent: z.enum(ACCENT_NAMES as [AccentName, ...AccentName[]]),
    periodLabel: z.enum(['Week', 'Topic', 'Module']),
    displayOrder: z.number().int(),
    quizzes: z.array(
      z
        .object({
          id: z.string().regex(/^[a-z0-9]+\.[a-z0-9-]+$/),
          title: z.string(),
          description: z.string(),
          weekNumbers: z.array(z.number().int().positive()).min(1),
        })
        .strict(),
    ),
  })
  .strict()

export const LessonFileSchema = z
  .object({
    key: lessonKey,
    legacySectionId: z.string().optional(),
    title: Inline,
    summary: Inline,
    displayOrder: z.number().int().positive(),
    blocks: BlocksSchema.min(1),
  })
  .strict()

export const WeekFileSchema = z
  .object({
    unitId: z.string(),
    number: z.number().int().positive(),
    /** Shown instead of "Topic 20" for material that is not a teaching week, e.g. "Assessment 2". Such weeks use numbers from 20 up. */
    label: z.string().min(1).max(30).optional(),
    title: z.string(),
    shortTitle: z.string(),
    description: z.string(),
    sources: z.string().optional(),
    topicTitle: z.string(),
    intro: BlocksSchema,
    objectives: z.array(Inline),
    lessons: z.array(LessonFileSchema).min(1),
    keyTakeaways: z.array(Inline),
    commonMistakes: z.array(z.object({ wrong: Inline, right: Inline }).strict()),
    /** Keys are permanent: flashcard progress is stored against them. */
    glossary: z.array(z.object({ key: cardKey, term: Inline, definition: Inline }).strict()),
    flashcards: z.array(z.object({ key: cardKey, front: Inline, back: Inline }).strict()),
    formulas: z.array(z.object({ name: Inline, formula: Inline, use: Inline.optional(), example: Inline.optional() }).strict()),
    comparisons: z.array(
      z
        .object({ key: z.string(), title: Inline, a: Inline, b: Inline, rows: z.array(z.array(Inline).length(3)), tip: Inline.optional() })
        .strict(),
    ),
    coverage: z.array(
      z.object({ material: z.string(), covers: z.string(), lessonKey: lessonKey.nullable(), note: z.string().optional() }).strict(),
    ),
  })
  .strict()
  .superRefine((w, ctx) => {
    const keys = new Set<string>()
    w.lessons.forEach((l, i) => {
      if (!l.key.startsWith(`${w.unitId}.w${w.number}.`)) ctx.addIssue({ code: 'custom', path: ['lessons', i, 'key'], message: `must start with ${w.unitId}.w${w.number}.` })
      if (keys.has(l.key)) ctx.addIssue({ code: 'custom', path: ['lessons', i, 'key'], message: 'duplicate lesson key' })
      keys.add(l.key)
    })
    const cardKeys = new Set<string>()
    for (const [list, name] of [[w.glossary, 'glossary'], [w.flashcards, 'flashcards']] as const)
      list.forEach((c, i) => {
        if (!c.key.startsWith(`${w.unitId}.w${w.number}.`)) ctx.addIssue({ code: 'custom', path: [name, i, 'key'], message: `must start with ${w.unitId}.w${w.number}.` })
        if (cardKeys.has(c.key)) ctx.addIssue({ code: 'custom', path: [name, i, 'key'], message: 'duplicate card key' })
        cardKeys.add(c.key)
      })
    w.coverage.forEach((c, i) => {
      if (c.lessonKey && !keys.has(c.lessonKey)) ctx.addIssue({ code: 'custom', path: ['coverage', i, 'lessonKey'], message: 'points at a lesson that does not exist' })
    })
  })

export const QuestionFileSchema = z
  .object({ unitId: z.string(), week: z.number().int().positive(), questions: z.array(QuestionSchema) })
  .strict()
  .superRefine((f, ctx) => {
    f.questions.forEach((q, i) => {
      if (!q.key.startsWith(`${f.unitId}.`)) ctx.addIssue({ code: 'custom', path: ['questions', i, 'key'], message: `must start with ${f.unitId}.` })
      if (q.week != null && q.week !== f.week) ctx.addIssue({ code: 'custom', path: ['questions', i, 'week'], message: 'week does not match the file' })
    })
  })

export type UnitFile = z.infer<typeof UnitFileSchema>
export type WeekFile = z.infer<typeof WeekFileSchema>
export type QuestionFile = z.infer<typeof QuestionFileSchema>
