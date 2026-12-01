import type { ReactNode } from 'react'
import type { Block, ListItem } from '@/content/schema/blocks'
import { renderInline } from '@/content/inline'
import { Callout, Collapsible, Source } from '@/components/ui'
import { InteractiveBlock } from '@/interactives/InteractiveBlock'

/** Renders validated lesson blocks with trusted components only. */
export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </>
  )
}

function ListItems({ items }: { items: ListItem[] }) {
  return (
    <>
      {items.map((item, i) =>
        typeof item === 'string' ? (
          <li key={i}>{renderInline(item)}</li>
        ) : (
          <li key={i}>
            {renderInline(item.text)}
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
      return <p>{renderInline(block.text)}</p>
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
          <div className="formula">{block.expression}</div>
          {block.explanation && <p className="!mt-1 text-sm text-slate-600 dark:text-slate-400">{renderInline(block.explanation)}</p>}
        </figure>
      )
    case 'table':
      return (
        <div className="overflow-x-auto">
          <table>
            {block.caption && <caption className="mb-2 text-left text-sm font-semibold">{renderInline(block.caption)}</caption>}
            <thead>
              <tr>
                {block.header.map((h, i) => (
                  <th key={i} scope="col">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{renderInline(c)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'collapsible':
      return (
        <Collapsible title={renderInline(block.title)} tone={block.tone}>
          <Blocks blocks={block.blocks} />
        </Collapsible>
      )
    case 'interactive':
      return <InteractiveBlock component={block.component} props={block.props} title={block.title} caption={block.caption} />
  }
}
