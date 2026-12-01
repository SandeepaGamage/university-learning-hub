// Converts one legacy study site into University Learning Hub content files.
//
// It walks the React element trees produced by the legacy JSX (see load.mjs) and maps every element to a
// validated block. Anything it cannot map is recorded as an issue; `strict` issues make the run fail so
// content is never silently dropped.
import { escapeInline } from '../../src/content/inlineParse.ts'

const FRAGMENT = Symbol.for('react.fragment')
const isEl = (x) => x != null && typeof x === 'object' && '$$typeof' in x
const nameOf = (el) => (typeof el.type === 'string' ? el.type : el.type === FRAGMENT ? 'Fragment' : el.type?.displayName || el.type?.name || 'Unknown')

/** Components promoted to shared, data-driven platform components (Phase 5 builds their renderers). */
const SHARED_COMPONENTS = {
  Journal: 'plain',
  TAccount: 'plain',
  Statement: 'plain',
  InfoGrid: 'plain',
  Flow: 'plain',
  VS: 'plain',
  Sorter: 'card',
  ClickSort: 'card',
  OrderGame: 'card',
  Explorer: 'card',
}

const ALORE_TONE = { A: 'sky', L: 'amber', O: 'violet', R: 'emerald', E: 'rose' }
const INLINE_TAGS = new Set(['strong', 'b', 'em', 'i', 'code', 'sub', 'sup', 'a', 'span', 'br', 'Alore', 'Fragment'])

/** Same number format as the legacy accounting tables (en-AU, negatives in brackets). */
export function money(v) {
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'string') return v
  const d = Number.isInteger(v) ? 0 : 2
  const s = Math.abs(v).toLocaleString('en-AU', { minimumFractionDigits: d, maximumFractionDigits: d })
  return `${v < 0 ? '(' : ''}${s}${v < 0 ? ')' : ''}`
}

export function createConverter(unitId) {
  const issues = [] // { level: 'strict' | 'note', where, message }
  const components = new Map() // registry key -> { count, frame, props:Set }
  const stats = { blocks: {}, inlineMarks: 0 }
  let where = ''

  const issue = (level, message) => issues.push({ level, where, message })
  const count = (type) => (stats.blocks[type] = (stats.blocks[type] ?? 0) + 1)

  class NotInline extends Error {}

  function text(s) {
    return escapeInline(String(s).replace(/\s+/g, ' '))
  }

  function inline(node) {
    if (node == null || typeof node === 'boolean') return ''
    if (typeof node === 'string' || typeof node === 'number') return text(node)
    if (Array.isArray(node)) return node.map(inline).join('')
    if (!isEl(node)) throw new NotInline(`Unexpected value ${JSON.stringify(node)?.slice(0, 60)}`)
    const n = nameOf(node)
    const kids = () => inline(node.props.children)
    const wrap = (m, close = m) => {
      const inner = kids()
      if (!inner.trim()) return inner
      // Markers must hug the text: move surrounding spaces outside them.
      const lead = inner.match(/^\s*/)[0]
      const trail = inner.match(/\s*$/)[0]
      stats.inlineMarks++
      return `${lead}${m}${inner.trim()}${close}${trail}`
    }
    switch (n) {
      case 'strong':
      case 'b':
        return wrap('**')
      case 'em':
      case 'i':
        return wrap('*')
      case 'sub':
        return wrap('~')
      case 'sup':
        return wrap('^')
      case 'code': {
        const raw = plain(node.props.children)
        return raw.includes('`') ? text(raw) : `\`${raw}\``
      }
      case 'a':
        return `[${kids()}](${node.props.href})`
      case 'br':
        issue('note', 'Line break inside text was replaced with a space')
        return ' '
      case 'span':
        if (node.props.className) issue('note', `Styled <span class="${node.props.className}"> kept as plain text`)
        return kids()
      case 'Alore': {
        const k = node.props.k
        const label = node.props.children != null ? kids() : text(k)
        return `{{${ALORE_TONE[k] ?? 'slate'}:${label}}}`
      }
      case 'Fragment':
        return kids()
      default:
        throw new NotInline(`<${n}> is not inline`)
    }
  }

  function plain(node) {
    if (node == null || typeof node === 'boolean') return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(plain).join('')
    if (isEl(node)) return plain(node.props.children)
    return ''
  }

  const isInlineNode = (c) => c == null || typeof c === 'boolean' || typeof c === 'string' || typeof c === 'number' || (isEl(c) && INLINE_TAGS.has(nameOf(c)) && (nameOf(c) !== 'Fragment' || flat(c.props.children).every(isInlineNode)))

  function flat(children) {
    const out = []
    const visit = (c) => {
      if (Array.isArray(c)) c.forEach(visit)
      else out.push(c)
    }
    visit(children)
    return out
  }

  /** Text or JSX in a "rich" field becomes blocks. */
  function richBlocks(v) {
    if (v == null) return undefined
    if (typeof v === 'string') return v.trim() ? [{ type: 'paragraph', text: text(v.trim()) }] : undefined
    return blocks(v)
  }

  /** Text or JSX that should be one line of inline text. */
  function richInline(v) {
    if (v == null) return undefined
    try {
      return inline(v).trim()
    } catch (e) {
      if (!(e instanceof NotInline)) throw e
      issue('note', `Expected one line of text but found blocks (${e.message}); kept the plain text`)
      return text(plain(v)).trim()
    }
  }

  function blocks(node) {
    const out = []
    let buf = []
    const flush = () => {
      if (!buf.length) return
      const t = buf.map(inline).join('').trim()
      buf = []
      if (t) {
        out.push({ type: 'paragraph', text: t })
        count('paragraph')
      }
    }
    for (const c of flat(node)) {
      if (isInlineNode(c)) {
        buf.push(c)
        continue
      }
      flush()
      if (isEl(c) && nameOf(c) === 'Fragment') out.push(...blocks(c.props.children))
      else out.push(...block(c))
    }
    flush()
    return out
  }

  function listItems(children) {
    return flat(children)
      .filter((li) => li != null && li !== false && !(typeof li === 'string' && !li.trim()))
      .map((li) => {
        if (!isEl(li) || nameOf(li) !== 'li') {
          issue('strict', `List contains <${isEl(li) ? nameOf(li) : typeof li}> instead of <li>`)
          return richInline(li) ?? ''
        }
        const parts = flat(li.props.children)
        const nested = parts.filter((p) => isEl(p) && (nameOf(p) === 'ul' || nameOf(p) === 'ol'))
        const rest = parts.filter((p) => !nested.includes(p))
        let t
        if (rest.every(isInlineNode)) t = inline(rest).trim()
        else {
          issue('note', 'List item contained paragraphs; joined into one line')
          t = rest
            .map((p) => (isInlineNode(p) ? inline(p) : richInline(p.props?.children ?? p)))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim()
        }
        if (!nested.length) return t
        if (nested.length > 1) issue('note', 'List item had several nested lists; merged them')
        return { text: t, items: nested.flatMap((l) => listItems(l.props.children)) }
      })
  }

  function cell(el, inBody) {
    const c = { text: richInline(el.props.children) ?? '' }
    if (el.props.colSpan > 1) c.colSpan = el.props.colSpan
    if (el.props.rowSpan > 1) c.rowSpan = el.props.rowSpan
    if (inBody && nameOf(el) === 'th') c.header = true
    return Object.keys(c).length === 1 ? c.text : c
  }

  function htmlTable(el) {
    let header
    const rows = []
    const rowsOf = (n) => flat(n.props.children).filter((r) => isEl(r) && nameOf(r) === 'tr')
    for (const part of flat(el.props.children)) {
      if (!isEl(part)) continue
      const n = nameOf(part)
      if (n === 'thead') {
        const trs = rowsOf(part)
        if (trs.length !== 1) issue('note', `Table header had ${trs.length} rows; extra header rows moved into the body`)
        trs.forEach((tr, i) => {
          const cells = flat(tr.props.children).filter(isEl).map((c) => cell(c, false))
          if (i === 0) header = cells
          else rows.push(cells.map((x) => (typeof x === 'string' ? { text: x, header: true } : { ...x, header: true })))
        })
      } else if (n === 'tbody' || n === 'tfoot') rowsOf(part).forEach((tr) => rows.push(flat(tr.props.children).filter(isEl).map((c) => cell(c, true))))
      else if (n === 'tr') rows.push(flat(part.props.children).filter(isEl).map((c) => cell(c, true)))
      else if (n === 'caption') continue
      else issue('strict', `Unexpected <${n}> inside a table`)
    }
    if (!header && rows.length && rows[0].every((c) => typeof c === 'object' && c.header)) header = rows.shift().map((c) => ({ ...c, header: undefined }))
    count('table')
    return { type: 'table', ...(header ? { header: header.map(stripHeader) } : {}), rows }
  }

  const stripHeader = (c) => {
    if (typeof c === 'string') return c
    const { header: _h, ...rest } = c
    return Object.keys(rest).length === 1 ? rest.text : rest
  }

  /** JSON-safe props for a registry component; JSX becomes inline text (or blocks when it is block content). */
  function serial(v, path) {
    if (v == null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return typeof v === 'string' ? text(v) : v
    if (Array.isArray(v)) return v.map((x, i) => serial(x, `${path}[${i}]`))
    if (isEl(v)) {
      try {
        return inline(v).trim()
      } catch (e) {
        if (!(e instanceof NotInline)) throw e
        issue('note', `Prop ${path} holds block content; stored as blocks`)
        return { blocks: blocks(v) }
      }
    }
    if (typeof v === 'function') {
      issue('strict', `Prop ${path} is a function and cannot be stored as content`)
      return undefined
    }
    if (typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, serial(x, `${path}.${k}`)]))
    return v
  }

  function component(n, props, key, frame) {
    const { children, ...rest } = props
    const entry = components.get(key) ?? { count: 0, frame, props: new Set() }
    entry.count++
    Object.keys(rest).forEach((k) => entry.props.add(k))
    components.set(key, entry)
    if (children != null) issue('note', `<${n}> had child content; stored as props.children`)
    const p = serial(rest, n)
    if (children != null) p.children = serial(children, `${n}.children`)
    count('interactive')
    return { type: 'interactive', component: key, frame, props: p }
  }

  function block(el) {
    if (!isEl(el)) {
      issue('strict', `Unexpected value at block level: ${JSON.stringify(el)?.slice(0, 80)}`)
      return []
    }
    const n = nameOf(el)
    const p = el.props
    switch (n) {
      case 'p': {
        const kids = flat(p.children)
        if (kids.every(isInlineNode)) {
          const t = inline(kids).trim()
          if (!t) return []
          if (p.className) issue('note', `Paragraph style "${p.className}" not carried over`)
          count('paragraph')
          return [{ type: 'paragraph', text: t }]
        }
        issue('note', 'Paragraph contained block content; split into blocks')
        return blocks(kids)
      }
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
        count('heading')
        return [{ type: 'heading', level: n === 'h4' || n === 'h5' ? 4 : 3, text: richInline(p.children) }]
      case 'ul':
      case 'ol': {
        count('list')
        const items = listItems(p.children)
        return items.length ? [{ type: 'list', style: n === 'ul' ? 'bullet' : 'number', items }] : []
      }
      case 'table':
        return [htmlTable(el)]
      case 'div':
        if (p.className && !/^(my-\d|mt-\d|space-y-\d|grid|overflow-x-auto)/.test(p.className)) issue('note', `Layout <div class="${p.className}"> flattened`)
        return blocks(p.children)
      case 'Callout':
      case 'SlideNote': {
        count('callout')
        const variant = n === 'SlideNote' ? 'slide' : (p.type ?? 'info')
        return [{ type: 'callout', variant, ...(p.title ? { title: richInline(p.title) } : {}), blocks: blocks(p.children) }]
      }
      case 'Concept': {
        count('concept')
        const b = { type: 'concept', title: richInline(p.title) }
        if (p.source) b.source = richInline(p.source)
        for (const k of ['meaning', 'why', 'identify', 'everyday', 'business', 'quiz', 'answer']) {
          const v = richBlocks(p[k])
          if (v?.length) b[k] = v
        }
        return [b]
      }
      case 'Steps': {
        count('example')
        const b = { type: 'example', problem: richBlocks(p.problem) ?? [], steps: (p.steps ?? []).map((s) => richBlocks(s) ?? []) }
        if (p.title) b.title = richInline(p.title)
        if (p.source) {
          b.source = richInline(p.source)
          if (/extra/i.test(p.source)) b.extra = true
        }
        const r = richBlocks(p.result)
        if (r?.length) b.result = r
        if (!b.steps.length) issue('strict', 'Worked example has no steps')
        return [b]
      }
      case 'Formula': {
        count('formula')
        const b = { type: 'formula', expression: richInline(p.children) }
        if (p.note) b.explanation = richInline(p.note)
        return [b]
      }
      case 'Collapsible':
        count('collapsible')
        return [{ type: 'collapsible', title: richInline(p.title), ...(p.tone && p.tone !== 'default' ? { tone: p.tone } : {}), blocks: blocks(p.children) }]
      case 'Table': {
        count('table')
        const fmt = (c) => (typeof c === 'number' ? money(c) : (richInline(c) ?? ''))
        const b = { type: 'table', rows: (p.rows ?? []).map((r) => r.map(fmt)) }
        if (p.head) b.header = p.head.map(fmt)
        if (p.foot) b.foot = p.foot.map(fmt)
        if (p.caption) b.caption = richInline(p.caption)
        if (p.numCols?.length) b.numericColumns = p.numCols
        if (p.small) b.compact = true
        return [b]
      }
      default:
        if (n in SHARED_COMPONENTS) return [component(n, p, `core.${n}`, SHARED_COMPONENTS[n])]
        if (/^[A-Z]/.test(n)) return [component(n, p, `${unitId}.${n}`, 'card')]
        issue('strict', `Unsupported element <${n}>`)
        return []
    }
  }

  return {
    issues,
    components,
    stats,
    setWhere: (w) => (where = w),
    blocks,
    richInline,
    text,
  }
}
