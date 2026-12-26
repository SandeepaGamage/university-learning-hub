import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { parseInline, type InlineNode, type TagTone } from './inlineParse'

export function isSafeHref(href: string): boolean {
  return (href.startsWith('/') && !href.startsWith('//')) || /^https:\/\/[^\s]+$/.test(href)
}

const TAG_CLASS: Record<TagTone, string> = {
  accent: 'bg-accent-100 text-accent-800 dark:bg-accent-900/50 dark:text-accent-200',
  sky: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
  violet: 'bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200',
  slate: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
}

/** Draws a run of plain text. Not used inside links, code or chips. */
export type RenderText = (text: string) => ReactNode

function render(nodes: InlineNode[], text?: RenderText): ReactNode[] {
  return nodes.map((n, k) => {
    switch (n.t) {
      case 'text':
        return <Fragment key={k}>{text ? text(n.v) : n.v}</Fragment>
      case 'b':
        return <strong key={k}>{render(n.c, text)}</strong>
      case 'i':
        return <em key={k}>{render(n.c, text)}</em>
      case 'sup':
        return <sup key={k}>{render(n.c)}</sup>
      case 'sub':
        return <sub key={k}>{render(n.c)}</sub>
      case 'code':
        return (
          <code key={k} className="kbd">
            {n.v}
          </code>
        )
      case 'tag':
        return (
          <span key={k} className={`inline-block rounded px-1.5 py-0.5 text-xs font-bold ${TAG_CLASS[n.tone]}`}>
            {render(n.c)}
          </span>
        )
      case 'link':
        if (!isSafeHref(n.href)) return <Fragment key={k}>{render(n.c)}</Fragment>
        return n.href.startsWith('/') ? (
          <Link key={k} to={n.href} className="font-medium text-accent-700 underline decoration-accent-300 underline-offset-2 hover:decoration-accent-600 dark:text-accent-300">
            {render(n.c)}
          </Link>
        ) : (
          <a key={k} href={n.href} target="_blank" rel="noopener noreferrer" className="font-medium text-accent-700 underline underline-offset-2 dark:text-accent-300">
            {render(n.c)}
          </a>
        )
    }
  })
}

/** Renders the safe inline markup used in lesson content. Never uses innerHTML. */
export function renderInline(text: string, renderText?: RenderText): ReactNode {
  return render(parseInline(text), renderText)
}
