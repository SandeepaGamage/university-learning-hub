/**
 * Finding highlighted words again.
 *
 * A highlight is saved as the exact words (the quote), up to 32 characters before and after them
 * (the context), and roughly where they were. To show it later, we look for the quote in the
 * lesson's text and pick the place whose context matches best.
 *
 * If the lesson has been updated (a new version) we only accept a place we are confident about:
 * otherwise the highlight is reported as "text changed" rather than stuck onto the wrong sentence.
 */
export const CONTEXT = 32

export interface Anchor {
  quote: string
  prefix: string
  suffix: string
  /** Where the quote started in the lesson text when it was made. A hint only. */
  pos: number
}

/** The anchor for text[start, end). Leading and trailing spaces are left out of the quote. */
export function makeAnchor(text: string, start: number, end: number): Anchor & { start: number; end: number } {
  while (start < end && /\s/.test(text[start])) start++
  while (end > start && /\s/.test(text[end - 1])) end--
  return { quote: text.slice(start, end), prefix: text.slice(Math.max(0, start - CONTEXT), start), suffix: text.slice(end, end + CONTEXT), pos: start, start, end }
}

/** Widen a selection that stops part-way through a word so it covers the whole word. */
export function snapToWords(text: string, start: number, end: number): [number, number] {
  const word = /[\p{L}\p{N}'’-]/u
  while (start > 0 && start < end && word.test(text[start - 1]) && word.test(text[start])) start--
  while (end < text.length && end > start && word.test(text[end]) && word.test(text[end - 1])) end++
  return [start, end]
}

/** How many characters at the end of `a` match the end of `b`. */
function sameEnd(a: string, b: string) {
  let n = 0
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++
  return n
}
/** How many characters at the start of `a` match the start of `b`. */
function sameStart(a: string, b: string) {
  let n = 0
  while (n < a.length && n < b.length && a[n] === b[n]) n++
  return n
}

export interface Found {
  start: number
  end: number
}

/**
 * Where the anchor is in `text`, or null when it cannot be found confidently.
 * `sameVersion`: the lesson has not changed since the highlight was made, so the best match is
 * trusted even if the quote appears more than once.
 */
export function findAnchor(text: string, a: Anchor, sameVersion: boolean): Found | null {
  if (!a.quote) return null
  const hits: { start: number; score: number }[] = []
  for (let i = text.indexOf(a.quote); i !== -1; i = text.indexOf(a.quote, i + 1)) {
    const before = text.slice(Math.max(0, i - a.prefix.length), i)
    const after = text.slice(i + a.quote.length, i + a.quote.length + a.suffix.length)
    hits.push({ start: i, score: sameEnd(before, a.prefix) + sameStart(after, a.suffix) })
    if (hits.length > 500) break
  }
  if (!hits.length) return null
  hits.sort((x, y) => y.score - x.score || Math.abs(x.start - a.pos) - Math.abs(y.start - a.pos))
  const best = hits[0]
  const found = { start: best.start, end: best.start + a.quote.length }
  if (sameVersion) return found

  // The lesson changed. Accept the match only when it is clearly the right place.
  const context = a.prefix.length + a.suffix.length
  const strong = context === 0 || best.score >= Math.min(12, context)
  if (hits.length === 1) return strong || a.quote.length >= 20 ? found : null
  const runnerUp = hits[1].score
  return strong && best.score > runnerUp ? found : null
}

/** Spaces collapsed, for comparing DOM text with the lesson's plain text. */
export const squash = (s: string) => s.replace(/\s+/g, ' ').trim()
