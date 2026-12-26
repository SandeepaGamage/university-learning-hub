import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { Lesson, Unit } from '@/content/schema/structure'
import { blocksToText } from '@/content/blockText'
import { Badge } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { newId, progress, useProgress, type Highlight, type HighlightColor } from '@/features/progress/store'
import { useDates } from '@/features/preferences/preferences'
import { findAnchor, makeAnchor, snapToWords, squash } from './anchor'
import { blockAt, canPaint, offsetOf, rangeHit, rangeOf, textMap } from './dom'
import { HIGHLIGHT_COLORS, swatchOf } from './colors'
import { HighlightEditor } from './HighlightEditor'
import { NoteEditor } from './NoteEditor'

/** Where a highlight is now: shown in the text, inside a closed section, or no longer in the lesson. */
export type HighlightStatus = 'ok' | 'hidden' | 'changed'
type NewHighlight = Omit<Highlight, 'createdAt' | 'editedAt'>
type Place = { top: number; left: number }
type Editing = { id: string; isNew: boolean; draft: NewHighlight; place: Place | null }

const PAINT_NAMES = [...HIGHLIGHT_COLORS.map((c) => `ulh-${c.id}`), 'ulh-note', 'ulh-flash']

/**
 * Highlights and notes for one lesson: select words to highlight them or add a note, click a
 * highlight to change it, and a list of everything saved for this lesson under the text.
 */
export function LessonAnnotations({ lesson, unit, rootRef }: { lesson: Lesson; unit: Unit; rootRef: RefObject<HTMLElement | null> }) {
  const state = useProgress()
  const dates = useDates()
  const mine = useMemo(() => Object.entries(state.highlights).filter(([, h]) => h.lesson === lesson.key), [state.highlights, lesson.key])
  const notes = useMemo(
    () =>
      Object.entries(state.notes)
        .filter(([, n]) => n.lesson === lesson.key)
        .sort(([, a], [, b]) => b.editedAt - a.editedAt),
    [state.notes, lesson.key],
  )
  const plain = useMemo(() => squash(blocksToText(lesson.blocks)), [lesson.blocks])
  const ranges = useRef(new Map<string, Range>())
  const [status, setStatus] = useState<Record<string, HighlightStatus>>({})
  const [order, setOrder] = useState<string[]>([])
  const [pending, setPending] = useState<(ReturnType<typeof makeAnchor> & Place & { tooLong: boolean }) | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [noteEditor, setNoteEditor] = useState<string | 'new' | null>(null)
  const usingToolbar = useRef(false)
  const paints = canPaint()

  // ---------- Find each highlight in the lesson on screen, and colour it ----------
  const resolve = useCallback(() => {
    const root = rootRef.current
    if (!root) return
    const map = textMap(root)
    const next: Record<string, HighlightStatus> = {}
    const pos: [string, number][] = []
    ranges.current.clear()
    for (const [id, h] of mine) {
      const f = findAnchor(map.text, h, h.version === lesson.version)
      const r = f && rangeOf(map, f.start, f.end)
      if (f && r) {
        ranges.current.set(id, r)
        next[id] = 'ok'
        pos.push([id, f.start])
      } else {
        // Words that are in the lesson but not on screen are inside a closed section or a step not shown yet.
        next[id] = !map.text.includes(h.quote) && plain.includes(squash(h.quote)) ? 'hidden' : 'changed'
        pos.push([id, 1e9 + h.pos])
      }
    }
    paint(mine, ranges.current)
    setStatus((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
    const ids = pos.sort((a, b) => a[1] - b[1]).map(([id]) => id)
    setOrder((prev) => (prev.join() === ids.join() ? prev : ids))
  }, [mine, lesson.version, plain, rootRef])

  useEffect(() => {
    resolve()
    const root = rootRef.current
    if (!root || typeof MutationObserver === 'undefined') return
    let frame = 0
    const obs = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(resolve)
    })
    obs.observe(root, { childList: true, subtree: true, characterData: true })
    return () => {
      obs.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [resolve, rootRef])
  useEffect(() => () => clearPaint(), [])

  // ---------- Selecting words shows the highlight toolbar ----------
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const check = () => {
      const root = rootRef.current
      const sel = document.getSelection()
      if (!root || !sel || sel.rangeCount === 0 || sel.isCollapsed) {
        if (!usingToolbar.current) setPending(null)
        return
      }
      const r = sel.getRangeAt(0)
      if (!root.contains(r.startContainer) || !root.contains(r.endContainer)) return setPending(null)
      const map = textMap(root)
      const a = makeAnchor(map.text, ...snapToWords(map.text, offsetOf(root, r.startContainer, r.startOffset), offsetOf(root, r.endContainer, r.endOffset)))
      if (!a.quote.trim()) return setPending(null)
      const rect = typeof r.getBoundingClientRect === 'function' ? r.getBoundingClientRect() : { bottom: 0, left: 0, width: 0 }
      setPending({ ...a, top: rect.bottom + window.scrollY + 8, left: rect.left + rect.width / 2 + window.scrollX, tooLong: a.quote.length > 2000 })
    }
    const onChange = () => {
      clearTimeout(timer)
      timer = setTimeout(check, 150)
    }
    document.addEventListener('selectionchange', onChange)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('selectionchange', onChange)
    }
  }, [rootRef])

  // ---------- Clicking a highlight opens it ----------
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const onClick = (e: MouseEvent) => {
      if (!document.getSelection()?.isCollapsed) return
      if ((e.target as Element).closest?.('a,button,input,select,textarea,label')) return
      for (const [id, r] of ranges.current) {
        if (rangeHit(r, e.clientX, e.clientY)) {
          const h = progress.get().highlights[id]
          if (h) setEditing({ id, isNew: false, draft: h, place: { top: e.clientY + window.scrollY + 12, left: e.clientX + window.scrollX } })
          return
        }
      }
    }
    root.addEventListener('click', onClick)
    return () => root.removeEventListener('click', onClick)
  }, [rootRef])

  const create = (color: HighlightColor, withNote: boolean) => {
    const root = rootRef.current
    if (!pending || pending.tooLong || !root) return
    const draft: NewHighlight = {
      unit: unit.id,
      lesson: lesson.key,
      version: lesson.version,
      block: blockAt(root, pending.start),
      pos: pending.pos,
      quote: pending.quote,
      prefix: pending.prefix,
      suffix: pending.suffix,
      color,
      note: '',
    }
    const id = newId()
    if (withNote) setEditing({ id, isNew: true, draft, place: { top: pending.top, left: pending.left } })
    else progress.saveHighlight(id, draft)
    usingToolbar.current = false
    document.getSelection()?.removeAllRanges()
    setPending(null)
  }

  const goTo = (id: string) => {
    const r = ranges.current.get(id)
    if (!r) return
    const el = r.startContainer.parentElement
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el?.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
    flash(r)
  }

  const list = order.filter((id) => state.highlights[id]?.lesson === lesson.key)

  return (
    <>
      {pending &&
        createPortal(
          <div
            role="toolbar"
            aria-label="Highlight the selected words"
            className="glass-pop rounded-2xl fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 flex animate-fadeUp flex-wrap items-center gap-2 p-2 sm:absolute sm:inset-x-auto sm:bottom-auto sm:-translate-x-1/2"
            style={matchMedia('(min-width: 640px)') ? { top: pending.top, left: clampX(pending.left, 150) } : undefined}
            onPointerDown={(e) => {
              usingToolbar.current = true
              e.preventDefault()
            }}
          >
            {pending.tooLong ? (
              <span className="px-2 text-sm">Select less text to highlight it (up to 2,000 characters).</span>
            ) : (
              <>
                {HIGHLIGHT_COLORS.map((c) => (
                  <button key={c.id} type="button" aria-label={`Highlight ${c.label.toLowerCase()}`} title={`Highlight ${c.label.toLowerCase()}`} onClick={() => create(c.id, false)} className={`h-8 w-8 rounded-full ${c.swatch} transition hover:scale-110`} />
                ))}
                <span className="mx-1 h-6 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
                <button type="button" className="btn-soft !px-3 !py-1.5" onClick={() => create('yellow', true)}>
                  <Icon name="notes" className="h-4 w-4" /> Add note
                </button>
              </>
            )}
          </div>,
          document.body,
        )}

      {editing &&
        createPortal(
          <div
            role="dialog"
            aria-label={editing.isNew ? 'New highlight' : 'Edit highlight'}
            className={`glass-pop rounded-2xl fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 max-h-[80vh] animate-fadeUp overflow-y-auto p-4 sm:inset-x-auto sm:bottom-auto sm:w-96 sm:-translate-x-1/2 ${editing.place ? 'sm:absolute' : 'sm:left-1/2 sm:top-24'}`}
            style={editing.place && matchMedia('(min-width: 640px)') ? { top: editing.place.top, left: clampX(editing.place.left, 200) } : undefined}
          >
            <HighlightEditor
              quote={editing.draft.quote}
              color={editing.draft.color}
              note={editing.draft.note}
              onCancel={() => setEditing(null)}
              onSave={(color, note) => {
                progress.saveHighlight(editing.id, { ...editing.draft, color, note })
                setEditing(null)
              }}
              onDelete={
                editing.isNew
                  ? undefined
                  : () => {
                      progress.deleteHighlight(editing.id)
                      setEditing(null)
                    }
              }
            />
          </div>,
          document.body,
        )}

      <section className="card mt-10 p-5" aria-labelledby="my-annotations">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="my-annotations" className="flex items-center gap-2 font-bold">
            <Icon name="notes" className="h-5 w-5 text-accent-600 dark:text-accent-400" /> My highlights and notes
          </h2>
          {noteEditor !== 'new' && (
            <button type="button" className="btn-soft !py-1.5" onClick={() => setNoteEditor('new')}>
              Add a note to this lesson
            </button>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Select any words in the lesson to highlight them or add a note. Only you can see them.
          {!paints && mine.length > 0 && ' This browser cannot colour highlights in the text, but they are all listed here.'}
        </p>

        {noteEditor === 'new' && (
          <div className="mt-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <NoteEditor
              lockUnit
              units={[]}
              initial={{ unit: unit.id, lesson: lesson.key, title: '', body: '', tags: [], pinned: false }}
              onCancel={() => setNoteEditor(null)}
              onSave={(n) => {
                progress.saveNote(newId(), n)
                setNoteEditor(null)
              }}
            />
          </div>
        )}

        {notes.length > 0 && (
          <ul className="mt-4 space-y-3" aria-label="Notes for this lesson">
            {notes.map(([id, n]) =>
              noteEditor === id ? (
                <li key={id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <NoteEditor
                    lockUnit
                    units={[]}
                    initial={n}
                    onCancel={() => setNoteEditor(null)}
                    onSave={(d) => {
                      progress.saveNote(id, d)
                      setNoteEditor(null)
                    }}
                    onDelete={() => {
                      progress.deleteNote(id)
                      setNoteEditor(null)
                    }}
                  />
                </li>
              ) : (
                <li key={id} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold">{n.title}</div>
                      {n.body && <div className="mt-0.5 whitespace-pre-line text-sm text-slate-600 dark:text-slate-400">{n.body}</div>}
                      <div className="mt-1 flex flex-wrap gap-1">
                        {n.tags.map((t) => (
                          <Badge key={t}>#{t}</Badge>
                        ))}
                        <span className="text-xs text-slate-500">{dates.date(n.editedAt)}</span>
                      </div>
                    </div>
                    <button type="button" className="btn-ghost shrink-0 !px-2.5 !py-1" onClick={() => setNoteEditor(id)} aria-label={`Edit note: ${n.title}`}>
                      Edit
                    </button>
                  </div>
                </li>
              ),
            )}
          </ul>
        )}

        {list.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800" aria-label="Highlights in this lesson">
            {list.map((id) => {
              const h = state.highlights[id]
              const s = status[id] ?? 'ok'
              return (
                <li key={id} className="flex items-start gap-3 py-3">
                  <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${swatchOf(h.color)}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-3 text-sm">"{h.quote}"</div>
                    {h.note && <div className="mt-1 whitespace-pre-line text-sm text-slate-600 dark:text-slate-400">{h.note}</div>}
                    {s !== 'ok' && (
                      <div className="mt-1">
                        {s === 'changed' ? (
                          <Badge tone="amber">Text changed: these words are no longer in the lesson</Badge>
                        ) : (
                          <Badge>Inside a closed section or a step not shown yet</Badge>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="flex shrink-0 gap-1">
                    {s === 'ok' && (
                      <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => goTo(id)} aria-label={`Show in lesson: ${h.quote.slice(0, 60)}`}>
                        Show
                      </button>
                    )}
                    <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => setEditing({ id, isNew: false, draft: h, place: null })} aria-label={`Edit highlight: ${h.quote.slice(0, 60)}`}>
                      Edit
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}

/** Keep a popup's centre far enough from the screen edges. */
const clampX = (x: number, half: number) => Math.min(Math.max(x, window.scrollX + half + 8), window.scrollX + document.documentElement.clientWidth - half - 8)
const matchMedia = (q: string) => typeof window.matchMedia === 'function' && window.matchMedia(q).matches

function paint(list: [string, Highlight][], ranges: Map<string, Range>) {
  if (!canPaint()) return
  const byColor = new Map<string, Range[]>()
  const withNote: Range[] = []
  for (const [id, h] of list) {
    const r = ranges.get(id)
    if (!r || h.color === 'none') continue
    byColor.set(h.color, [...(byColor.get(h.color) ?? []), r])
    if (h.note) withNote.push(r)
  }
  for (const c of HIGHLIGHT_COLORS) CSS.highlights.set(`ulh-${c.id}`, new Highlight(...(byColor.get(c.id) ?? [])))
  CSS.highlights.set('ulh-note', new Highlight(...withNote))
}
function clearPaint() {
  if (canPaint()) for (const n of PAINT_NAMES) CSS.highlights.delete(n)
}
let flashTimer: ReturnType<typeof setTimeout> | undefined
function flash(r: Range) {
  if (!canPaint()) return
  CSS.highlights.set('ulh-flash', new Highlight(r))
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => CSS.highlights.delete('ulh-flash'), 1600)
}
