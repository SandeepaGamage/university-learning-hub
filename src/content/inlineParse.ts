/**
 * Parser for the safe inline markup used in lesson text.
 *
 *   **bold**   *italic*   `code`   ^superscript^   ~subscript~
 *   [link text](/internal/path or https://...)
 *   {{tone:chip text}}   tone = accent | sky | amber | violet | emerald | rose | slate
 *   \*  \`  \^  \~  \[  \]  \{  \}  \\   (backslash makes the next character literal)
 *
 * Output is a small syntax tree; the renderer turns it into React elements (never HTML strings).
 */
export const TAG_TONES = ['accent', 'sky', 'amber', 'violet', 'emerald', 'rose', 'slate'] as const
export type TagTone = (typeof TAG_TONES)[number]

export type InlineNode =
  | { t: 'text'; v: string }
  | { t: 'b' | 'i' | 'sup' | 'sub'; c: InlineNode[] }
  | { t: 'code'; v: string }
  | { t: 'link'; href: string; c: InlineNode[] }
  | { t: 'tag'; tone: TagTone; c: InlineNode[] }

const ESCAPABLE = new Set(['*', '`', '^', '~', '[', ']', '{', '}', '\\', '(', ')'])

/** Escape plain text so it renders literally. */
export function escapeInline(s: string): string {
  let out = ''
  for (const ch of s) out += ESCAPABLE.has(ch) && ch !== '(' && ch !== ')' ? `\\${ch}` : ch
  return out
}

export function parseInline(src: string): InlineNode[] {
  let i = 0

  function pushText(nodes: InlineNode[], v: string) {
    const last = nodes.at(-1)
    if (last && last.t === 'text') last.v += v
    else nodes.push({ t: 'text', v })
  }

  // Look ahead for a closing delimiter (ignoring escaped chars) so an unmatched opener is treated as text.
  function hasClose(from: number, close: string): boolean {
    for (let j = from; j < src.length; j++) {
      if (src[j] === '\\') {
        j++
        continue
      }
      if (src.startsWith(close, j)) return true
    }
    return false
  }

  function parse(stop: string | null): InlineNode[] {
    const nodes: InlineNode[] = []
    while (i < src.length) {
      const ch = src[i]
      if (ch === '\\' && i + 1 < src.length) {
        pushText(nodes, src[i + 1])
        i += 2
        continue
      }
      if (stop && src.startsWith(stop, i)) {
        i += stop.length
        return nodes
      }
      if (src.startsWith('**', i) && hasClose(i + 2, '**')) {
        i += 2
        nodes.push({ t: 'b', c: parse('**') })
        continue
      }
      if (ch === '*' && src[i + 1] !== ' ' && hasClose(i + 1, '*')) {
        i += 1
        nodes.push({ t: 'i', c: parse('*') })
        continue
      }
      if (ch === '`') {
        const end = src.indexOf('`', i + 1)
        if (end > i) {
          nodes.push({ t: 'code', v: src.slice(i + 1, end) })
          i = end + 1
          continue
        }
      }
      if ((ch === '^' || ch === '~') && src[i + 1] !== ' ' && hasClose(i + 1, ch)) {
        i += 1
        nodes.push({ t: ch === '^' ? 'sup' : 'sub', c: parse(ch) })
        continue
      }
      if (ch === '{' && src.startsWith('{{', i)) {
        const m = /^\{\{(accent|sky|amber|violet|emerald|rose|slate):/.exec(src.slice(i))
        if (m && hasClose(i + m[0].length, '}}')) {
          i += m[0].length
          nodes.push({ t: 'tag', tone: m[1] as TagTone, c: parse('}}') })
          continue
        }
      }
      if (ch === '[' && hasClose(i + 1, '](')) {
        const save = i
        i += 1
        const label = parse('](')
        const end = src.indexOf(')', i)
        const href = end >= 0 ? src.slice(i, end) : ''
        if (end >= 0 && !/\s/.test(href)) {
          i = end + 1
          nodes.push({ t: 'link', href, c: label })
          continue
        }
        i = save
      }
      pushText(nodes, ch)
      i += 1
    }
    return nodes
  }

  return parse(null)
}

/** Plain text of inline markup (for search, summaries and accessibility labels). */
export function inlineToText(src: string): string {
  const walk = (ns: InlineNode[]): string => ns.map((n) => ('v' in n ? n.v : walk(n.c))).join('')
  return walk(parseInline(src))
}
