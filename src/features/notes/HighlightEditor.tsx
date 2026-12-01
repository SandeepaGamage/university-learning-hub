import { useEffect, useId, useRef, useState } from 'react'
import type { HighlightColor } from '@/features/progress/store'
import { HIGHLIGHT_COLORS } from './colors'

/** Change a highlight's colour and note, or delete it. */
export function HighlightEditor({
  quote,
  color: initialColor,
  note: initialNote,
  onSave,
  onDelete,
  onCancel,
  autoFocus = true,
}: {
  quote: string
  color: HighlightColor
  note: string
  onSave: (color: HighlightColor, note: string) => void
  onDelete?: () => void
  onCancel: () => void
  autoFocus?: boolean
}) {
  const [color, setColor] = useState<HighlightColor>(initialColor === 'none' ? 'yellow' : initialColor)
  const [note, setNote] = useState(initialNote)
  const [confirm, setConfirm] = useState(false)
  const noteId = useId()
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (autoFocus) area.current?.focus({ preventScroll: true })
  }, [autoFocus])

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(color, note.trim())
      }}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
    >
      <blockquote className="line-clamp-3 border-l-4 border-yellow-300 pl-3 text-sm italic text-slate-600 dark:text-slate-400">{quote}</blockquote>
      <fieldset>
        <legend className="mb-1 text-sm font-bold">Colour</legend>
        <div className="flex gap-2">
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-label={c.label}
              aria-pressed={color === c.id}
              onClick={() => setColor(c.id)}
              className={`h-8 w-8 rounded-full ${c.swatch} ring-offset-2 ring-offset-white transition dark:ring-offset-slate-900 ${color === c.id ? 'ring-2 ring-slate-900 dark:ring-white' : ''}`}
            />
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={noteId} className="mb-1 block text-sm font-bold">
          Note <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <textarea ref={area} id={noteId} className="input min-h-[90px]" value={note} onChange={(e) => setNote(e.target.value)} maxLength={5000} placeholder="Why this matters, an example, a question to ask…" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-primary">
          Save
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        {onDelete &&
          (confirm ? (
            <span className="ml-auto flex items-center gap-1 text-sm">
              <button type="button" className="btn bg-rose-600 !px-2.5 !py-1 text-white hover:bg-rose-700" onClick={onDelete}>
                Yes, delete
              </button>
              <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => setConfirm(false)}>
                Keep
              </button>
            </span>
          ) : (
            <button type="button" className="btn-ghost ml-auto text-rose-600 dark:text-rose-400" onClick={() => setConfirm(true)}>
              Delete highlight
            </button>
          ))}
      </div>
    </form>
  )
}
