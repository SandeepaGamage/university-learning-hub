import { z } from 'zod'

/**
 * Lesson content is stored as validated JSON blocks, never as HTML or code.
 *
 * Inline text uses a tiny, safe markdown subset parsed by src/content/inline.tsx:
 *   **bold**  *italic*  `code`  ^superscript^  ~subscript~  [link text](/path or https://...)
 * Anything else is shown as plain text.
 */
export const Inline = z.string()
export type Inline = z.infer<typeof Inline>

export const CALLOUT_VARIANTS = ['info', 'tip', 'warn', 'mistake', 'lecture', 'extra', 'quiz', 'slide'] as const
export type CalloutVariant = (typeof CALLOUT_VARIANTS)[number]

/** Registry keys look like `eco100.SupplyDemandLab` (unit-specific) or `core.StepDiagram` (shared). */
export const ComponentKey = z.string().regex(/^[a-z0-9]+\.[A-Za-z0-9]+$/, 'Interactive keys look like "core.StepDiagram" or "eco100.SupplyDemandLab"')

export type ListItem = Inline | { text: Inline; items: ListItem[] }

export type Block =
  | { type: 'paragraph'; text: Inline }
  | { type: 'heading'; level: 3 | 4; text: Inline }
  | { type: 'list'; style: 'bullet' | 'number'; items: ListItem[] }
  | { type: 'callout'; variant: CalloutVariant; title?: Inline; blocks: Block[] }
  | {
      type: 'concept'
      title: Inline
      source?: Inline
      meaning?: Block[]
      why?: Block[]
      identify?: Block[]
      everyday?: Block[]
      business?: Block[]
      quiz?: Block[]
      answer?: Block[]
    }
  | { type: 'steps'; title?: Inline; steps: { title?: Inline; blocks: Block[] }[] }
  | { type: 'formula'; expression: string; label?: Inline; explanation?: Inline }
  | { type: 'table'; caption?: Inline; header: Inline[]; rows: Inline[][] }
  | { type: 'collapsible'; title: Inline; tone?: 'default' | 'answer'; blocks: Block[] }
  | { type: 'interactive'; component: string; title?: Inline; caption?: Inline; props: Record<string, unknown> }

const ListItemSchema: z.ZodType<ListItem> = z.lazy(() => z.union([Inline, z.object({ text: Inline, items: z.array(ListItemSchema) }).strict()]))

export const BlockSchema: z.ZodType<Block> = z.lazy(() => {
  const blocks = z.array(BlockSchema)
  return z.discriminatedUnion('type', [
    z.object({ type: z.literal('paragraph'), text: Inline }).strict(),
    z.object({ type: z.literal('heading'), level: z.union([z.literal(3), z.literal(4)]), text: Inline }).strict(),
    z.object({ type: z.literal('list'), style: z.enum(['bullet', 'number']), items: z.array(ListItemSchema).min(1) }).strict(),
    z.object({ type: z.literal('callout'), variant: z.enum(CALLOUT_VARIANTS), title: Inline.optional(), blocks }).strict(),
    z
      .object({
        type: z.literal('concept'),
        title: Inline,
        source: Inline.optional(),
        meaning: blocks.optional(),
        why: blocks.optional(),
        identify: blocks.optional(),
        everyday: blocks.optional(),
        business: blocks.optional(),
        quiz: blocks.optional(),
        answer: blocks.optional(),
      })
      .strict(),
    z.object({ type: z.literal('steps'), title: Inline.optional(), steps: z.array(z.object({ title: Inline.optional(), blocks }).strict()).min(1) }).strict(),
    z.object({ type: z.literal('formula'), expression: z.string().min(1), label: Inline.optional(), explanation: Inline.optional() }).strict(),
    z.object({ type: z.literal('table'), caption: Inline.optional(), header: z.array(Inline).min(1), rows: z.array(z.array(Inline)) }).strict(),
    z.object({ type: z.literal('collapsible'), title: Inline, tone: z.enum(['default', 'answer']).optional(), blocks }).strict(),
    z.object({ type: z.literal('interactive'), component: ComponentKey, title: Inline.optional(), caption: Inline.optional(), props: z.record(z.unknown()) }).strict(),
  ]).superRefine((b, ctx) => {
    if (b.type === 'table') {
      b.rows.forEach((r, i) => {
        if (r.length !== b.header.length) ctx.addIssue({ code: 'custom', path: ['rows', i], message: 'Every table row needs one cell per header column' })
      })
    }
  }) as unknown as z.ZodType<Block>
})

export const BlocksSchema = z.array(BlockSchema)
