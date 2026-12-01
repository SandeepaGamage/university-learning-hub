import type { Block, ListItem, TableCell } from './schema/blocks'
import { inlineToText } from './inlineParse'

const cell = (c: TableCell) => inlineToText(typeof c === 'string' ? c : c.text)
const item = (i: ListItem): string => (typeof i === 'string' ? inlineToText(i) : `${inlineToText(i.text)} ${i.items.map(item).join(' ')}`)

/** Plain text of lesson blocks, for search. Interactive settings are included when they hold text. */
export function blocksToText(blocks: Block[]): string {
  const out: string[] = []
  const walk = (bs: Block[]) => {
    for (const b of bs) {
      switch (b.type) {
        case 'paragraph':
        case 'heading':
          out.push(inlineToText(b.text))
          break
        case 'list':
          out.push(...b.items.map(item))
          break
        case 'callout':
        case 'collapsible':
          if (b.title) out.push(inlineToText(b.title))
          walk(b.blocks)
          break
        case 'concept':
          out.push(inlineToText(b.title))
          for (const k of ['meaning', 'why', 'identify', 'everyday', 'business', 'quiz', 'answer'] as const) walk(b[k] ?? [])
          break
        case 'example':
          if (b.title) out.push(inlineToText(b.title))
          walk(b.problem)
          b.steps.forEach(walk)
          if (b.result) walk(b.result)
          break
        case 'steps':
          if (b.title) out.push(inlineToText(b.title))
          for (const st of b.steps) {
            if (st.title) out.push(inlineToText(st.title))
            walk(st.blocks)
          }
          break
        case 'formula':
          out.push(inlineToText(b.expression))
          break
        case 'table':
          for (const r of [b.header ?? [], ...b.rows]) out.push(r.map(cell).join(' '))
          break
        case 'interactive':
          out.push(JSON.stringify(b.props).replace(/"[a-zA-Z]+":/g, ' ').replace(/[{}[\]",]/g, ' '))
          break
        default:
          break
      }
    }
  }
  walk(blocks)
  return out.join(' ').replace(/\s+/g, ' ')
}
