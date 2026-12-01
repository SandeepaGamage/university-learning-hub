import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

/**
 * Renders the safe inline markdown subset used in lesson content.
 * It never uses innerHTML: every token becomes a React element, so content cannot inject markup or scripts.
 */
const TOKEN = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\^[^^\s]+\^|~[^~\s]+~|\[[^\]]+\]\([^)\s]+\))/g

export function isSafeHref(href: string): boolean {
  return href.startsWith('/') || /^https:\/\/[^\s]+$/.test(href)
}

export function renderInline(text: string): ReactNode {
  const parts = text.split(TOKEN)
  return parts.map((part, i) => {
    if (!part) return null
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{renderInline(part.slice(2, -2))}</strong>
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{renderInline(part.slice(1, -1))}</em>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={i} className="kbd">{part.slice(1, -1)}</code>
    if (part.startsWith('^') && part.endsWith('^') && part.length > 2) return <sup key={i}>{part.slice(1, -1)}</sup>
    if (part.startsWith('~') && part.endsWith('~') && part.length > 2) return <sub key={i}>{part.slice(1, -1)}</sub>
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
    if (link) {
      const [, label, href] = link
      if (!isSafeHref(href)) return <Fragment key={i}>{label}</Fragment>
      return href.startsWith('/') ? (
        <Link key={i} to={href} className="font-medium text-accent-700 underline decoration-accent-300 underline-offset-2 hover:decoration-accent-600 dark:text-accent-300">
          {label}
        </Link>
      ) : (
        <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-accent-700 underline underline-offset-2 dark:text-accent-300">
          {label}
        </a>
      )
    }
    return <Fragment key={i}>{part}</Fragment>
  })
}
