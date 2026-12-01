import { useId, useState, type FormEvent } from 'react'
import { cleanTags, type Note } from '@/features/progress/store'

export type NoteDraft = Omit<Note, 'createdAt' | 'editedAt'>

/** Write or edit one of the student's own notes. Plain text; tags are separated by commas. */
export function NoteEditor({
  initial,
  units,
  onSave,
  onCancel,
  onDelete,
  lockUnit = false,
}: {
  initial: NoteDraft
  units: { id: string; code: string }[]
  onSave: (n: NoteDraft) => void
  onCancel: () => void
  onDelete?: () => void
  /** Notes made from a lesson keep that lesson's unit. */
  lockUnit?: boolean
}) {
  const [title, setTitle] = useState(initial.title)
  const [body, setBody] = useState(initial.body)
  const [tags, setTags] = useState(initial.tags.join(', '))
  const [unit, setUnit] = useState(initial.unit ?? '')
  const [pinned, setPinned] = useState(initial.pinned)
  const [confirm, setConfirm] = useState(false)
  const ids = { title: useId(), body: useId(), tags: useId(), unit: useId() }
  const parsed = cleanTags(tags.split(','))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    onSave({ ...initial, title: title.trim(), body, tags: parsed, unit: unit || null, pinned })
  }

  return (
    <form onSubmit={submit} className="space-y-3" onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <div>
        <label htmlFor={ids.title} className="mb-1 block text-sm font-bold">
          Title
        </label>
        <input id={ids.title} className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required placeholder="e.g. How to answer elasticity questions" autoFocus />
      </div>
      <div>
        <label htmlFor={ids.body} className="mb-1 block text-sm font-bold">
          Note
        </label>
        <textarea id={ids.body} className="input min-h-[140px]" value={body} onChange={(e) => setBody(e.target.value)} maxLength={20000} />
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor={ids.tags} className="mb-1 block text-sm font-bold">
            Tags <span className="font-normal text-slate-500">(separate with commas)</span>
          </label>
          <input id={ids.tags} className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="exam, definitions" />
          {parsed.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1" aria-label="Tags that will be saved">
              {parsed.map((t) => (
                <span key={t} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>
        {!lockUnit && (
          <div>
            <label htmlFor={ids.unit} className="mb-1 block text-sm font-bold">
              Unit
            </label>
            <select id={ids.unit} className="input sm:!w-auto" value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="">No unit</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.code}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4" /> Pin to the top of my notes
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-primary">
          Save note
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        {onDelete &&
          (confirm ? (
            <span className="ml-auto flex flex-wrap items-center gap-1 text-sm">
              Delete this note?
              <button type="button" className="btn bg-rose-600 !px-2.5 !py-1 text-white hover:bg-rose-700" onClick={onDelete}>
                Yes, delete
              </button>
              <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => setConfirm(false)}>
                Keep
              </button>
            </span>
          ) : (
            <button type="button" className="btn-ghost ml-auto text-rose-600 dark:text-rose-400" onClick={() => setConfirm(true)}>
              Delete note
            </button>
          ))}
      </div>
    </form>
  )
}
