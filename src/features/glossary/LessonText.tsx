import { Fragment, useContext, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { renderInline } from '@/content/inline'
import { TermsContext } from './context'
import { splitTerms, type GlossaryTerm } from './terms'

/** Lesson text with its glossary words marked: tap or press Enter on one to see what it means. */
export function LessonText({ text }: { text: string }) {
  const hits = useContext(TermsContext).get(text)
  if (!hits) return renderInline(text)
  const used = new Set<string>()
  return renderInline(text, (run) =>
    splitTerms(run, hits, used).map((p, i) => (typeof p === 'string' ? <Fragment key={i}>{p}</Fragment> : <Term key={i} term={p.term} text={p.text} />)),
  )
}

const WIDTH = 320

function Term({ term, text }: { term: GlossaryTerm; text: string }) {
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)
  const ref = useRef<HTMLSpanElement>(null)
  const open = place !== null

  const toggle = () => {
    if (open) return setPlace(null)
    if (!document.getSelection()?.isCollapsed) return // the reader is selecting words to highlight
    const r = ref.current!.getBoundingClientRect()
    const width = Math.min(WIDTH, window.innerWidth - 16)
    setPlace({ top: r.bottom + window.scrollY + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)) + window.scrollX })
  }

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key !== 'Escape') return
        e.preventDefault() // Esc closes the meaning first, not focus reading
      } else if (ref.current?.contains(e.target as Node)) return
      setPlace(null)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    toggle()
  }

  // A span rather than a button, so the words can still be selected and highlighted. The meaning is
  // shown outside the lesson text, because highlights are found by their position in that text.
  return (
    <>
      <span
        ref={ref}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-label={`${text}: show meaning`}
        onClick={toggle}
        onKeyDown={onKey}
        className="cursor-help underline decoration-slate-400 decoration-dotted decoration-2 underline-offset-4 hover:decoration-slate-700 dark:decoration-slate-500 dark:hover:decoration-slate-200"
      >
        {text}
      </span>
      {place &&
        createPortal(
          <div
            role="status"
            style={{ position: 'absolute', top: place.top, left: place.left, width: `min(${WIDTH}px, calc(100vw - 16px))` }}
            className="animate-fadeUp z-50 rounded-xl border border-slate-300 bg-white p-4 text-[15px] leading-6 text-slate-800 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          >
            <div className="font-bold">{renderInline(term.term)}</div>
            <div className="mt-1">{renderInline(term.definition)}</div>
          </div>,
          document.body,
        )}
    </>
  )
}
