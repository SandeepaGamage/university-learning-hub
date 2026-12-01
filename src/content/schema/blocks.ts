import { z } from 'zod'

/**
 * Lesson content is stored as validated JSON blocks, never as HTML or code.
 *
 * Inline text uses a tiny, safe markdown subset parsed by src/content/inline.tsx:
 *   **bold**  *italic*  `code`  ^superscript^  ~subscript~  [link text](/path or https://...)  {{tone:chip}}
 * and backslash escapes. See src/content/inlineParse.ts. Anything else is shown as plain text.
 */
export const Inline = z.string()
export type Inline = z.infer<typeof Inline>

export const CALLOUT_VARIANTS = ['info', 'tip', 'warn', 'mistake', 'lecture', 'extra', 'quiz', 'slide'] as const
export type CalloutVariant = (typeof CALLOUT_VARIANTS)[number]

/** Registry keys look like `eco100.SupplyDemandLab` (unit-specific) or `core.StepDiagram` (shared). */
export const ComponentKey = z.string().regex(/^[a-z0-9]+\.[A-Za-z0-9]+$/, 'Interactive keys look like "core.StepDiagram" or "eco100.SupplyDemandLab"')

export type ListItem = Inline | { text: Inline; items: ListItem[] }

/** A table cell: plain inline text, or text with spanning/alignment. */
export type TableCell = Inline | { text: Inline; colSpan?: number; rowSpan?: number; header?: boolean }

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
  /** Worked example: the problem, then steps revealed one at a time, then the result. */
  | { type: 'example'; title?: Inline; source?: Inline; extra?: boolean; problem: Block[]; steps: Block[][]; result?: Block[] }
  | { type: 'formula'; expression: Inline; label?: Inline; explanation?: Inline }
  | {
      type: 'table'
      caption?: Inline
      header?: TableCell[]
      rows: TableCell[][]
      foot?: TableCell[]
      /** Zero-based columns holding numbers (right-aligned). */
      numericColumns?: number[]
      compact?: boolean
    }
  | { type: 'collapsible'; title: Inline; tone?: 'default' | 'answer'; blocks: Block[] }
  /** frame "card" = an activity with a titled card; "plain" = a display component shown inline (journal, statement…). */
  | { type: 'interactive'; component: string; title?: Inline; caption?: Inline; frame?: 'card' | 'plain'; props: Record<string, unknown> }

const TableCellSchema: z.ZodType<TableCell> = z.union([
  Inline,
  z.object({ text: Inline, colSpan: z.number().int().min(2).optional(), rowSpan: z.number().int().min(2).optional(), header: z.boolean().optional() }).strict(),
])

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
    z
      .object({ type: z.literal('example'), title: Inline.optional(), source: Inline.optional(), extra: z.boolean().optional(), problem: blocks, steps: z.array(blocks).min(1), result: blocks.optional() })
      .strict(),
    z.object({ type: z.literal('formula'), expression: Inline.min(1), label: Inline.optional(), explanation: Inline.optional() }).strict(),
    z
      .object({
        type: z.literal('table'),
        caption: Inline.optional(),
        header: z.array(TableCellSchema).min(1).optional(),
        rows: z.array(z.array(TableCellSchema)).min(1),
        foot: z.array(TableCellSchema).optional(),
        numericColumns: z.array(z.number().int().nonnegative()).optional(),
        compact: z.boolean().optional(),
      })
      .strict(),
    z.object({ type: z.literal('collapsible'), title: Inline, tone: z.enum(['default', 'answer']).optional(), blocks }).strict(),
    z
      .object({ type: z.literal('interactive'), component: ComponentKey, title: Inline.optional(), caption: Inline.optional(), frame: z.enum(['card', 'plain']).optional(), props: z.record(z.unknown()) })
      .strict(),
  ]).superRefine((b, ctx) => {
    if (b.type === 'table') {
      const issue = tableShapeIssue(b.header, b.rows)
      if (issue) ctx.addIssue({ code: 'custom', path: ['rows'], message: issue })
    }
  }) as unknown as z.ZodType<Block>
})

export const BlocksSchema = z.array(BlockSchema)

const span = (c: TableCell, k: 'colSpan' | 'rowSpan') => (typeof c === 'string' ? 1 : (c[k] ?? 1))

/** Checks every row covers the same number of columns once column and row spans are counted. */
export function tableShapeIssue(header: TableCell[] | undefined, rows: TableCell[][]): string | null {
  const width = header ? header.reduce((n, c) => n + span(c, 'colSpan'), 0) : rows[0].reduce((n, c) => n + span(c, 'colSpan'), 0)
  const carry: number[] = [] // remaining rows each column is still covered by a rowSpan from above
  for (let r = 0; r < rows.length; r++) {
    let col = 0
    const used = carry.map((n) => n > 0)
    for (const cell of rows[r]) {
      while (used[col]) col++
      const cs = span(cell, 'colSpan')
      const rs = span(cell, 'rowSpan')
      for (let k = 0; k < cs; k++) carry[col + k] = rs
      col += cs
    }
    while (used[col]) col++
    const covered = Math.max(col, used.length)
    if (covered !== width) return `Row ${r + 1} covers ${covered} columns but the table has ${width}`
    for (let k = 0; k < carry.length; k++) carry[k] = Math.max(0, (carry[k] ?? 0) - 1)
  }
  return null
}
