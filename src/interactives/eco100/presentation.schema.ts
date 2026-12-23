import { z } from 'zod'
import { Inline } from '@/content/schema/blocks'

/** Slides that have a picture in ./slides. */
export const SlideNumber = z.union([z.literal(8), z.literal(9), z.literal(10)])

/** Spoken text may use {prev} and {next}: the names of the speakers before and after, saved on the device. */
const script = { say: z.array(Inline).min(1), next: Inline }

export const CaseSlideProps = z.object({ slide: SlideNumber, alt: z.string().min(1) }).strict()
export const SlideScriptProps = z.object({ seconds: z.number().int().positive(), nextLabel: z.string().min(1), ...script }).strict()
export const HandoverNamesProps = z.object({ opening: Inline, closing: z.array(Inline).min(1) }).strict()
export const SlideRehearsalProps = z
  .object({
    slides: z.array(z.object({ slide: SlideNumber, alt: z.string().min(1), seconds: z.number().int().positive(), keys: z.array(Inline).min(1), ...script }).strict()).min(1),
    /** Item ids are permanent: ticks are saved against them. */
    checklist: z.array(z.object({ title: z.string(), items: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), text: Inline }).strict()).min(1) }).strict()),
  })
  .strict()
export const LecturerQuestionsProps = z
  .object({
    /** Question ids are permanent: ticks are saved against them. */
    questions: z
      .array(
        z
          .object({ id: z.string().regex(/^[a-z0-9-]+$/), level: z.enum(['Basic', 'Medium', 'Hard']), slide: SlideNumber, question: Inline, wants: Inline, answer: Inline, why: Inline, example: Inline })
          .strict(),
      )
      .min(1),
  })
  .strict()

export type CaseSlideProps = z.infer<typeof CaseSlideProps>
export type SlideScriptProps = z.infer<typeof SlideScriptProps>
export type HandoverNamesProps = z.infer<typeof HandoverNamesProps>
export type SlideRehearsalProps = z.infer<typeof SlideRehearsalProps>
export type LecturerQuestionsProps = z.infer<typeof LecturerQuestionsProps>
