import { z } from 'zod'
import { BlocksSchema, Inline } from '@/content/schema/blocks'

/**
 * Prop schemas for the shared teaching components. Text is safe inline markup (see blocks.ts);
 * longer bodies are lesson blocks. Nothing here can carry HTML or code.
 */
export const Rich = z.union([Inline, z.object({ blocks: BlocksSchema }).strict()])
export type Rich = z.infer<typeof Rich>

const amount = z.union([z.number(), z.string()])
const sourceProps = { source: z.string().optional(), extra: z.boolean().optional() }

export const JournalProps = z
  .object({
    title: Inline.optional(),
    entries: z
      .array(
        z
          .object({
            date: z.string().optional(),
            lines: z.array(z.object({ acc: Inline, dr: amount.optional(), cr: amount.optional(), tag: z.string().optional() }).strict()).min(1),
            note: Inline.optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict()

const tRow = z.tuple([Inline]).rest(amount)
export const TAccountProps = z
  .object({
    title: Inline,
    dr: z.array(tRow).default([]),
    cr: z.array(tRow).default([]),
    bal: z.object({ side: z.enum(['dr', 'cr']), amount }).strict().optional(),
    tone: z.enum(['a', 'l', 'o', 'r', 'e']).optional(),
  })
  .strict()

export const StatementProps = z
  .object({
    name: Inline,
    title: Inline,
    period: Inline,
    lines: z
      .array(
        z
          .object({
            label: Inline,
            amount: amount.optional(),
            sub: amount.optional(),
            indent: z.number().int().min(0).max(4).optional(),
            head: z.boolean().optional(),
            total: z.boolean().optional(),
            line: z.boolean().optional(),
            subLine: z.boolean().optional(),
            double: z.boolean().optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict()

export const InfoGridProps = z
  .object({
    source: z.string().optional(),
    cols: z.union([z.literal(2), z.literal(3)]).optional(),
    items: z.array(z.object({ title: Inline, tag: Inline.optional(), body: Rich, more: Rich.optional() }).strict()).min(1),
  })
  .strict()

export const FlowProps = z
  .object({
    title: Inline.optional(),
    numbered: z.boolean().optional(),
    ...sourceProps,
    steps: z.array(z.object({ label: z.string().optional(), title: Inline, body: Rich, outputs: z.array(Inline).optional() }).strict()).min(2),
  })
  .strict()

export const VSProps = z
  .object({ a: Inline, b: Inline, rows: z.array(z.array(Inline).length(3)).min(1) })
  .strict()

const category = z.object({ id: z.string().min(1), label: Inline, hint: Inline.optional() }).strict()

export const SorterProps = z
  .object({
    title: Inline,
    intro: Inline.optional(),
    ...sourceProps,
    categories: z.array(category).min(2),
    items: z.array(z.object({ text: Inline, answer: z.string(), why: Inline.optional() }).strict()).min(1),
  })
  .strict()
  .superRefine((p, ctx) => {
    const ids = new Set(p.categories.map((c) => c.id))
    p.items.forEach((it, i) => !ids.has(it.answer) && ctx.addIssue({ code: 'custom', path: ['items', i, 'answer'], message: `Unknown category "${it.answer}"` }))
  })

export const ClickSortProps = z
  .object({
    title: Inline,
    intro: Inline.optional(),
    ...sourceProps,
    cats: z.array(category).min(2),
    items: z.array(z.object({ text: Inline, cat: z.string(), why: Inline.optional() }).strict()).min(1),
  })
  .strict()
  .superRefine((p, ctx) => {
    const ids = new Set(p.cats.map((c) => c.id))
    p.items.forEach((it, i) => !ids.has(it.cat) && ctx.addIssue({ code: 'custom', path: ['items', i, 'cat'], message: `Unknown category "${it.cat}"` }))
  })

export const OrderGameProps = z
  .object({ title: Inline, intro: Inline.optional(), ...sourceProps, steps: z.array(Inline).min(2), explain: Inline.optional() })
  .strict()

export const ExplorerProps = z
  .object({
    title: Inline,
    intro: Inline.optional(),
    ...sourceProps,
    items: z.array(z.object({ label: Inline, sub: Inline.optional(), body: Rich }).strict()).min(1),
  })
  .strict()

export type JournalProps = z.infer<typeof JournalProps>
export type TAccountProps = z.infer<typeof TAccountProps>
export type StatementProps = z.infer<typeof StatementProps>
export type InfoGridProps = z.infer<typeof InfoGridProps>
export type FlowProps = z.infer<typeof FlowProps>
export type VSProps = z.infer<typeof VSProps>
export type SorterProps = z.infer<typeof SorterProps>
export type ClickSortProps = z.infer<typeof ClickSortProps>
export type OrderGameProps = z.infer<typeof OrderGameProps>
export type ExplorerProps = z.infer<typeof ExplorerProps>
