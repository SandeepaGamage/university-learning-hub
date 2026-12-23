import { z } from 'zod'
import { ACCENT_NAMES, type AccentName } from '@/design/accents'
import { BlocksSchema } from './blocks'

export const UnitSchema = z
  .object({
    id: z.string(),
    code: z.string().regex(/^[A-Z]{2,5}\d{2,4}$/),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(1),
    provider: z.string().optional(),
    description: z.string(),
    accent: z.enum(ACCENT_NAMES as [AccentName, ...AccentName[]]),
    /** How this unit names its teaching periods: some units say "Topic", others "Week". */
    periodLabel: z.enum(['Week', 'Topic', 'Module']),
    displayOrder: z.number().int(),
  })
  .strict()

export const WeekSchema = z
  .object({
    id: z.string(),
    unitId: z.string(),
    number: z.number().int().positive(),
    /** Replaces "Topic 20" for material that is not a teaching week, e.g. "Assessment 2". */
    label: z.string().min(1).max(30).optional(),
    title: z.string(),
    shortTitle: z.string(),
    description: z.string(),
    displayOrder: z.number().int(),
  })
  .strict()

export const LessonSummarySchema = z
  .object({
    id: z.string(),
    key: z.string(),
    weekId: z.string(),
    topicTitle: z.string(),
    title: z.string(),
    summary: z.string(),
    displayOrder: z.number().int(),
  })
  .strict()

export const LessonSchema = LessonSummarySchema.extend({
  version: z.number().int().positive(),
  objectives: z.array(z.string()),
  blocks: BlocksSchema,
}).strict()

export const QuizSchema = z
  .object({
    id: z.string(),
    unitId: z.string(),
    title: z.string(),
    description: z.string(),
    /** Weeks this quiz draws from (HRM200 Quiz 2 is cumulative: Weeks 1-5). */
    weekNumbers: z.array(z.number().int().positive()).min(1),
  })
  .strict()

export type Unit = z.infer<typeof UnitSchema>
export type Week = z.infer<typeof WeekSchema>
export type LessonSummary = z.infer<typeof LessonSummarySchema>
export type Lesson = z.infer<typeof LessonSchema>
export type Quiz = z.infer<typeof QuizSchema>
