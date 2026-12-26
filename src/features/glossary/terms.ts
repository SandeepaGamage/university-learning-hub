import type { Block, ListItem } from '@/content/schema/blocks'
import { parseInline, inlineToText, type InlineNode } from '@/content/inlineParse'

export interface GlossaryTerm {
  key: string
  term: string
  definition: string
  week: number
}

/** The words of a term to look for in a lesson: "Price elasticity of demand (PED)" gives the name and "PED". */
export function termForms(term: string): string[] {
  const plain = inlineToText(term).replace(/\s+/g, ' ').trim()
  const outside = plain.replace(/\s*\([^)]*\)/g, '').trim()
  const inside = [...plain.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim()).filter((s) => /^[A-Z][A-Z0-9&]{1,7}$/.test(s))
  const names = outside.split(/\s+\/\s+/).map((s) => s.trim())
  return [...new Set([...names, ...inside])].filter((s) => s.length >= 3 || /^[A-Z]{2}$/.test(s))
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Abbreviations must match exactly; other words match in any case, with or without a plural ending. */
function patternFor(form: string): RegExp {
  const abbreviation = /^[A-Z0-9&]+$/.test(form)
  const body = escape(form).replace(/['’]/g, "['’]")
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}${abbreviation ? 's?' : '(?:s|es)?'}(?![\\p{L}\\p{N}])`, abbreviation ? 'u' : 'iu')
}

/** Lesson strings that explain running text. Titles, tables and formulas are left alone. */
function readingText(blocks: Block[]): string[] {
  const out: string[] = []
  const items = (list: ListItem[]) => {
    for (const i of list) {
      if (typeof i === 'string') out.push(i)
      else {
        out.push(i.text)
        items(i.items)
      }
    }
  }
  const walk = (bs: Block[]) => {
    for (const b of bs) {
      if (b.type === 'paragraph') out.push(b.text)
      else if (b.type === 'list') items(b.items)
      else if (b.type === 'callout') walk(b.blocks)
      else if (b.type === 'concept') for (const k of ['meaning', 'why', 'identify', 'everyday', 'business'] as const) walk(b[k] ?? [])
      else if (b.type === 'steps') for (const s of b.steps) walk(s.blocks)
    }
  }
  walk(blocks)
  return out
}

/** Plain text that can hold a term: not inside links, code or chips. */
function plainRuns(nodes: InlineNode[]): string[] {
  return nodes.flatMap((n) => (n.t === 'text' ? [n.v] : n.t === 'b' || n.t === 'i' ? plainRuns(n.c) : []))
}

export interface TermHit {
  term: GlossaryTerm
  pattern: RegExp
}

/**
 * Which glossary words to mark in which piece of lesson text. Each word is marked once, where it
 * first appears, so the page does not fill up with underlines. When several weeks define a word,
 * the latest one up to the lesson's own week wins.
 */
export function markTerms(blocks: Block[], glossary: GlossaryTerm[], week: number): Map<string, TermHit[]> {
  const byForm = new Map<string, GlossaryTerm>()
  const rank = (t: GlossaryTerm) => (t.week <= week ? 1000 + t.week : -t.week)
  for (const t of glossary)
    for (const f of termForms(t.term)) {
      const k = f.toLowerCase()
      const had = byForm.get(k)
      if (!had || rank(t) > rank(had)) byForm.set(k, t)
    }
  const forms = glossary
    .flatMap((t) => termForms(t.term).filter((f) => byForm.get(f.toLowerCase()) === t).map((f) => ({ form: f, term: t, pattern: patternFor(f) })))
    .sort((a, b) => b.form.length - a.form.length)

  const texts = readingText(blocks).map((raw) => ({ raw, runs: plainRuns(parseInline(raw)) }))
  const out = new Map<string, TermHit[]>()
  const done = new Set<string>()
  for (const { raw, runs } of texts) {
    let left = runs
    for (const f of forms) {
      if (done.has(f.term.key) || !left.some((r) => f.pattern.test(r))) continue
      done.add(f.term.key)
      // The matched words are used up, so "demand" is not marked inside "law of demand".
      left = left.map((r) => r.replace(new RegExp(f.pattern.source, `${f.pattern.flags}g`), '\u0000'))
      out.set(raw, [...(out.get(raw) ?? []), { term: f.term, pattern: f.pattern }])
    }
  }
  return out
}

export type Piece = string | { text: string; term: GlossaryTerm }

/** Splits a run of text around the terms marked for it. `used` keeps each term to one mark. */
export function splitTerms(text: string, hits: TermHit[], used: Set<string>): Piece[] {
  let pieces: Piece[] = [text]
  for (const h of hits) {
    if (used.has(h.term.key)) continue
    pieces = pieces.flatMap((p) => {
      if (typeof p !== 'string' || used.has(h.term.key)) return [p]
      const m = h.pattern.exec(p)
      if (!m) return [p]
      used.add(h.term.key)
      return [p.slice(0, m.index), { text: m[0], term: h.term }, p.slice(m.index + m[0].length)].filter((x) => x !== '')
    })
  }
  return pieces
}
