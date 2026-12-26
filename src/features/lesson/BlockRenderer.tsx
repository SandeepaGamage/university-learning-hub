import { useState, type ReactNode } from 'react'
import type { Block, ListItem, TableCell } from '@/content/schema/blocks'
import { renderInline } from '@/content/inline'
import { Callout, Collapsible, Source } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { LessonText } from '@/features/glossary/LessonText'
import { InteractiveBlock } from '@/interactives/InteractiveBlock'

/** Renders validated lesson blocks with trusted components only. */
export function Blocks({ blocks, marked = false }: { blocks: Block[]; marked?: boolean }) {
  return (
    <>
      {blocks.map((b, i) =>
        marked ? (
          // Marks each top-level block, so a highlight remembers roughly where it is. No effect on layout.
          <div key={i} data-block={i} className="contents">
            <BlockView block={b} />
          </div>
        ) : (
          <BlockView key={i} block={b} />
        ),
      )}
    </>
  )
}

function ListItems({ items }: { items: ListItem[] }) {
  return (
    <>
      {items.map((item, i) =>
        typeof item === 'string' ? (
          <li key={i}>
            <LessonText text={item} />
          </li>
        ) : (
          <li key={i}>
            <LessonText text={item.text} />
            <ul>
              <ListItems items={item.items} />
            </ul>
          </li>
        ),
      )}
    </>
  )
}

const CONCEPT_PARTS = [
  ['meaning', 'In everyday language', 'bg-accent-600'],
  ['why', 'Why it exists / why it matters', 'bg-sky-600'],
  ['identify', 'How to spot it', 'bg-teal-600'],
  ['everyday', 'Everyday example', 'bg-emerald-600'],
  ['business', 'Business example', 'bg-amber-600'],
] as const

function BlockView({ block }: { block: Block }): ReactNode {
  switch (block.type) {
    case 'paragraph':
      return (
        <p>
          <LessonText text={block.text} />
        </p>
      )
    case 'heading':
      return block.level === 3 ? <h3>{renderInline(block.text)}</h3> : <h4>{renderInline(block.text)}</h4>
    case 'list':
      return block.style === 'bullet' ? (
        <ul>
          <ListItems items={block.items} />
        </ul>
      ) : (
        <ol>
          <ListItems items={block.items} />
        </ol>
      )
    case 'callout':
      return (
        <Callout variant={block.variant} title={block.title ? renderInline(block.title) : undefined}>
          <Blocks blocks={block.blocks} />
        </Callout>
      )
    case 'concept': {
      const parts = CONCEPT_PARTS.filter(([k]) => block[k]?.length)
      return (
        <div className="card my-6 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/60">
            <h4 className="!m-0 text-base font-bold">{renderInline(block.title)}</h4>
            {block.source && <Source>{renderInline(block.source)}</Source>}
          </div>
          <ol className="!my-0 !list-none space-y-4 !pl-0 px-5 py-4">
            {parts.map(([key, label, color], i) => (
              <li key={key} className="flex gap-3">
                <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${color}`}>{i + 1}</span>
                <div className="min-w-0 flex-1 [&>p:first-of-type]:mt-1">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
                  <Blocks blocks={block[key] ?? []} />
                </div>
              </li>
            ))}
          </ol>
          {block.quiz?.length ? (
            <div className="border-t border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="text-xs font-bold uppercase tracking-wide text-accent-600 dark:text-accent-300">How it could appear in a quiz</div>
              <Blocks blocks={block.quiz} />
              {block.answer?.length ? (
                <Collapsible title="Show how to answer it" tone="answer">
                  <Blocks blocks={block.answer} />
                </Collapsible>
              ) : null}
            </div>
          ) : null}
        </div>
      )
    }
    case 'steps':
      return (
        <div className="my-5">
          {block.title && <h4>{renderInline(block.title)}</h4>}
          <ol className="!list-none space-y-3 !pl-0">
            {block.steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-100 text-xs font-bold text-accent-700 dark:bg-accent-900/60 dark:text-accent-200">{i + 1}</span>
                <div className="min-w-0 flex-1 [&>p:first-child]:mt-1">
                  {s.title && <div className="font-semibold text-slate-900 dark:text-white">{renderInline(s.title)}</div>}
                  <Blocks blocks={s.blocks} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      )
    case 'formula':
      return (
        <figure className="my-4">
          {block.label && <figcaption className="mb-1 text-sm font-semibold">{renderInline(block.label)}</figcaption>}
          <div className="formula">{renderInline(block.expression)}</div>
          {block.explanation && <p className="!mt-1 text-sm text-slate-600 dark:text-slate-400">{renderInline(block.explanation)}</p>}
        </figure>
      )
    case 'table':
      return <TableView block={block} />
    case 'example':
      return <WorkedExample block={block} />
    case 'collapsible':
      return (
        <Collapsible title={renderInline(block.title)} tone={block.tone}>
          <Blocks blocks={block.blocks} />
        </Collapsible>
      )
    case 'interactive':
      return <InteractiveBlock component={block.component} props={block.props} title={block.title} caption={block.caption} frame={block.frame} />
  }
}

type TableBlock = Extract<Block, { type: 'table' }>

function Cell({ cell, as, numeric }: { cell: TableCell; as: 'td' | 'th'; numeric: boolean }) {
  const c = typeof cell === 'string' ? { text: cell } : cell
  const Tag = c.header ? 'th' : as
  return (
    <Tag colSpan={c.colSpan} rowSpan={c.rowSpan} scope={Tag === 'th' && as === 'th' ? 'col' : undefined} className={numeric ? 'whitespace-nowrap text-right font-mono tabular-nums' : undefined}>
      {renderInline(c.text)}
    </Tag>
  )
}

function TableView({ block }: { block: TableBlock }) {
  const num = new Set(block.numericColumns ?? [])
  return (
    <div className="overflow-x-auto">
      <table className={block.compact ? 'text-[13px]' : undefined}>
        {block.caption && <caption className="mb-2 text-left text-sm font-semibold">{renderInline(block.caption)}</caption>}
        {block.header && (
          <thead>
            <tr>
              {block.header.map((h, i) => (
                <Cell key={i} cell={h} as="th" numeric={num.has(i)} />
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {block.rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <Cell key={j} cell={c} as="td" numeric={num.has(j)} />
              ))}
            </tr>
          ))}
        </tbody>
        {block.foot && (
          <tfoot>
            <tr className="font-bold">
              {block.foot.map((c, j) => (
                <Cell key={j} cell={c} as="td" numeric={num.has(j)} />
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

function WorkedExample({ block }: { block: Extract<Block, { type: 'example' }> }) {
  const [shown, setShown] = useState(0)
  const done = shown >= block.steps.length
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
          <Icon name="calc" className="h-4 w-4" /> Worked example{block.title ? <>: {renderInline(block.title)}</> : null}
        </div>
        {block.source && <Source extra={block.extra}>{renderInline(block.source)}</Source>}
      </div>
      <div className="[&>p:first-child]:mt-0">
        <Blocks blocks={block.problem} />
      </div>
      <ol className="!my-3 !list-none space-y-2 !pl-0" aria-live="polite">
        {block.steps.slice(0, shown).map((s, i) => (
          <li key={i} className="animate-fadeUp flex gap-3 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
            <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">{i + 1}</span>
            <div className="min-w-0 flex-1 [&>p]:my-0.5">
              <Blocks blocks={s} />
            </div>
          </li>
        ))}
      </ol>
      {done && block.result && (
        <div className="animate-fadeUp rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 dark:border-emerald-900 dark:bg-emerald-950/40 [&>p]:my-1">
          <Blocks blocks={block.result} />
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {!done && (
          <button type="button" className="btn-soft" onClick={() => setShown((n) => n + 1)}>
            {shown === 0 ? 'Show the first step' : 'Next step'}
          </button>
        )}
        {!done && (
          <button type="button" className="btn-ghost" onClick={() => setShown(block.steps.length)}>
            Show all
          </button>
        )}
        {shown > 0 && (
          <button type="button" className="btn-ghost" onClick={() => setShown(0)}>
            <Icon name="redo" className="h-4 w-4" /> Start again
          </button>
        )}
      </div>
    </div>
  )
}
