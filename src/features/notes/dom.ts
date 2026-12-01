/**
 * Between the lesson on screen and plain text offsets. The lesson text is every text node inside
 * the lesson, in order; an offset is a position in that string.
 */
export interface TextMap {
  text: string
  nodes: Text[]
  /** Where each node starts in `text`. */
  starts: number[]
}

export function textMap(root: Node): TextMap {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  const starts: number[] = []
  let text = ''
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    nodes.push(n as Text)
    starts.push(text.length)
    text += (n as Text).data
  }
  return { text, nodes, starts }
}

/** The text offset of a point in the page (a Range boundary), or -1 if it is outside `root`. */
export function offsetOf(root: Node, node: Node, offset: number): number {
  if (!root.contains(node)) return -1
  const r = document.createRange()
  r.setStart(root, 0)
  r.setEnd(node, offset)
  return r.toString().length
}

/** A Range covering text[start, end). */
export function rangeOf(map: TextMap, start: number, end: number): Range | null {
  const at = (pos: number, isEnd: boolean): [Text, number] | null => {
    // The last node starting at or before pos (for an end, strictly before, so a range never ends at offset 0 of the next node).
    let lo = 0
    let hi = map.nodes.length - 1
    let found = -1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (isEnd ? map.starts[mid] < pos : map.starts[mid] <= pos) {
        found = mid
        lo = mid + 1
      } else hi = mid - 1
    }
    if (found < 0) return null
    const n = map.nodes[found]
    return [n, Math.min(n.data.length, pos - map.starts[found])]
  }
  const s = at(start, false)
  const e = at(end, true)
  if (!s || !e) return null
  const r = document.createRange()
  r.setStart(s[0], s[1])
  r.setEnd(e[0], e[1])
  return r
}

/** The top-level lesson block that holds a text offset (blocks are marked with data-block). */
export function blockAt(root: HTMLElement, pos: number): number {
  let best = 0
  for (const el of root.querySelectorAll<HTMLElement>('[data-block]')) {
    if (offsetOf(root, el, 0) <= pos) best = Number(el.dataset.block) || 0
    else break
  }
  return best
}

/** Whether the point (x, y) on screen is over the range's text. */
export function rangeHit(range: Range, x: number, y: number): boolean {
  if (typeof range.getClientRects !== 'function') return false
  for (const r of range.getClientRects()) if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1) return true
  return false
}

/** The browser can colour text without changing the page (CSS Custom Highlight API). */
export const canPaint = () => typeof CSS !== 'undefined' && 'highlights' in CSS && typeof (globalThis as { Highlight?: unknown }).Highlight === 'function'
