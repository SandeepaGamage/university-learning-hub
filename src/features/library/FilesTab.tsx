import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Bar, EmptyState, ErrorState, LoadingState } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { useAuth } from '@/features/auth/auth'
import { useDates } from '@/features/preferences/preferences'
import { cleanTags } from '@/features/progress/store'
import { useOnline } from '@/lib/online'
import type { UnitPlanData } from '@/features/planner/usePlannerData'
import { ACCEPT, ALLOWED_TYPES, MAX_TOTAL, canPreview, checkFile, formatBytes, useDocuments, type StudyDocument } from './documents'

const EMPTY: StudyDocument[] = []

/** Upload, preview, download, rename and delete the student's own files. */
export function FilesTab({ units, query, unitFilter, openId, collect }: { units: UnitPlanData[]; query: string; unitFilter: string; openId: string | null; collect: (d: StudyDocument) => ReactNode }) {
  const { configured, session } = useAuth()
  const online = useOnline()
  const docs = useDocuments()
  const [unit, setUnit] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState<string[]>([])
  const [drag, setDrag] = useState(false)
  const [preview, setPreview] = useState<StudyDocument | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const dates = useDates()
  const data = docs.list.data
  const list = data?.docs ?? EMPTY
  const used = docs.list.data?.used ?? 0
  const opened = useRef(false)

  useEffect(() => {
    if (opened.current || !openId) return
    const d = list.find((x) => x.id === openId)
    if (d) {
      opened.current = true
      setPreview(d)
    }
  }, [openId, list])

  if (!configured || !session)
    return (
      <EmptyState icon="download" title="Sign in to keep your own files">
        Files are kept in your account so you can open them on any device.{' '}
        {configured && (
          <Link to="/account" className="font-semibold text-accent-700 hover:underline dark:text-accent-300">
            Sign in
          </Link>
        )}
      </EmptyState>
    )

  const add = async (files: FileList | File[]) => {
    const problems: string[] = []
    let space = used
    const ok: File[] = []
    for (const f of Array.from(files)) {
      const why = checkFile(f, space)
      if (why) problems.push(why)
      else {
        ok.push(f)
        space += f.size
      }
    }
    setErrors(problems)
    for (const f of ok) {
      setBusy((b) => [...b, f.name])
      try {
        await docs.upload.mutateAsync({ file: f, unit: unit || null })
      } catch (e) {
        setErrors((x) => [...x, `"${f.name}" could not be uploaded: ${(e as Error).message}`])
      } finally {
        setBusy((b) => b.filter((n) => n !== f.name))
      }
    }
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    if (e.dataTransfer.files.length) void add(e.dataTransfer.files)
  }

  const q = query.trim().toLowerCase()
  const shown = list.filter((d) => (!unitFilter || d.unit === unitFilter) && (!q || [d.name, d.note, ...d.tags].join(' ').toLowerCase().includes(q)))

  return (
    <div>
      {!online && <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">You are offline. Your files will show again when you are back online.</p>}

      <div className="card mb-4 p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold">
            {formatBytes(used)} of 100 MB used
          </span>
          <span className="text-slate-500">{list.length} {list.length === 1 ? 'file' : 'files'}</span>
        </div>
        <Bar value={(100 * used) / MAX_TOTAL} label="Space used" />
        <div
          onDragOver={(e) => (e.preventDefault(), setDrag(true))}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          className={`mt-4 rounded-xl border-2 border-dashed p-5 text-center transition ${drag ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/30' : 'border-slate-300 dark:border-slate-700'}`}
        >
          <Icon name="download" className="mx-auto h-6 w-6 rotate-180 text-slate-400" />
          <p className="mt-2 text-sm">
            Drag files here, or{' '}
            <button type="button" className="font-semibold text-accent-700 underline-offset-2 hover:underline dark:text-accent-300" onClick={() => input.current?.click()} disabled={!online}>
              choose files
            </button>
          </p>
          <p className="mt-1 text-xs text-slate-500">PDFs, pictures, Word, PowerPoint, Excel and text files, up to 10 MB each.</p>
          <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" aria-label="Choose files to upload" onChange={(e) => (e.target.files && void add(e.target.files), (e.target.value = ''))} />
          <label className="mt-3 inline-flex items-center gap-2 text-sm">
            Unit for new files
            <select className="input !w-auto !py-1" value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="">No unit</option>
              {units.map((u) => (
                <option key={u.unit.id} value={u.unit.id}>
                  {u.unit.code}
                </option>
              ))}
            </select>
          </label>
        </div>
        {busy.length > 0 && (
          <p role="status" className="mt-3 flex items-center gap-2 text-sm">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent-600 border-t-transparent" aria-hidden="true" /> Uploading {busy.join(', ')}…
          </p>
        )}
        {errors.length > 0 && (
          <ul role="alert" className="mt-3 space-y-1 text-sm text-rose-700 dark:text-rose-300">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </div>

      {docs.list.isLoading ? (
        <LoadingState label="Loading your files" />
      ) : docs.list.isError ? (
        <ErrorState message={online ? 'Your files could not be loaded.' : 'You are offline.'} onRetry={() => docs.list.refetch()} />
      ) : shown.length === 0 ? (
        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">{list.length ? 'No files match your search.' : 'No files yet. Upload lecture notes, assignment briefs or anything else you want to keep with your study.'}</p>
      ) : (
        <ul className="card divide-y divide-slate-100 dark:divide-slate-800">
          {shown.map((d) => (
            <li key={d.id} className="p-3 sm:p-4">
              {editing === d.id ? (
                <EditDoc doc={d} units={units} onDone={() => setEditing(null)} save={(patch) => docs.update.mutateAsync({ id: d.id, patch })} />
              ) : (
                <div className="flex items-start gap-3">
                  <Icon name="notes" className="mt-1 h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
                  <div className="min-w-0 flex-1">
                    <button type="button" className="break-all text-left font-semibold hover:text-accent-700 dark:hover:text-accent-300" onClick={() => setPreview(d)}>
                      {d.name}
                    </button>
                    {d.note && <p className="text-sm text-slate-600 dark:text-slate-400">{d.note}</p>}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <Badge>{ALLOWED_TYPES[d.mime] ?? 'File'}</Badge>
                      {d.unit && <Badge tone="accent">{units.find((u) => u.unit.id === d.unit)?.unit.code ?? d.unit}</Badge>}
                      <span>{formatBytes(d.size)}</span>
                      <span>{dates.date(d.createdAt)}</span>
                      {d.tags.map((t) => (
                        <span key={t}>#{t}</span>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold">
                      <button type="button" className="text-accent-700 hover:underline dark:text-accent-300" onClick={() => setPreview(d)} aria-label={`Open ${d.name}`}>
                        Open
                      </button>
                      <button type="button" className="text-accent-700 hover:underline dark:text-accent-300" onClick={() => void download(docs.link, d)} aria-label={`Download ${d.name}`}>
                        Download
                      </button>
                      <button type="button" className="text-accent-700 hover:underline dark:text-accent-300" onClick={() => setEditing(d.id)} aria-label={`Edit ${d.name}`}>
                        Edit
                      </button>
                      {confirm === d.id ? (
                        <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                          Delete for good?
                          <button type="button" className="text-rose-700 hover:underline dark:text-rose-300" onClick={() => (docs.remove.mutate(d), setConfirm(null))}>
                            Yes, delete
                          </button>
                          <button type="button" className="hover:underline" onClick={() => setConfirm(null)}>
                            Keep it
                          </button>
                        </span>
                      ) : (
                        <button type="button" className="text-rose-700 hover:underline dark:text-rose-300" onClick={() => setConfirm(d.id)} aria-label={`Delete ${d.name}`}>
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                  {collect(d)}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {docs.remove.isError && <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">The file could not be deleted. Check your connection and try again.</p>}
      {preview && <Preview doc={preview} getLink={docs.link} onClose={() => setPreview(null)} />}
    </div>
  )
}

/** Fetch the file through a short-lived private link and keep it in this tab only. */
async function fetchFile(getLink: (d: StudyDocument) => Promise<string>, d: StudyDocument): Promise<Response> {
  const res = await fetch(await getLink(d))
  if (!res.ok) throw new Error('The file could not be opened')
  return res
}
const fetchBlob = async (getLink: (d: StudyDocument) => Promise<string>, d: StudyDocument) => new Blob([await (await fetchFile(getLink, d)).arrayBuffer()], { type: d.mime })

async function download(getLink: (d: StudyDocument, download?: boolean) => Promise<string>, d: StudyDocument) {
  const url = URL.createObjectURL(await fetchBlob(getLink, d))
  const a = document.createElement('a')
  a.href = url
  a.download = d.name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

function Preview({ doc, getLink, onClose }: { doc: StudyDocument; getLink: (d: StudyDocument, download?: boolean) => Promise<string>; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [text, setText] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const close = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  useEffect(() => {
    let gone = false
    let made: string | null = null
    close.current?.focus()
    const show = async () => {
      if (doc.mime.startsWith('text/')) {
        const t = await (await fetchFile(getLink, doc)).text()
        if (!gone) setText(t.slice(0, 200_000))
      } else {
        const b = await fetchBlob(getLink, doc)
        if (!gone) setUrl((made = URL.createObjectURL(b)))
      }
    }
    if (canPreview(doc.mime)) show().catch(() => !gone && setError(true))
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => {
      gone = true
      document.removeEventListener('keydown', esc)
      if (made) URL.revokeObjectURL(made)
    }
  }, [doc, getLink, onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-6" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="glass-pop flex max-h-full w-full max-w-4xl rounded-2xl flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-slate-200 p-3 dark:border-slate-800">
          <h2 id={titleId} className="min-w-0 flex-1 truncate font-bold">
            {doc.name}
          </h2>
          <button type="button" className="btn-soft !py-1 text-sm" onClick={() => void download(getLink, doc)}>
            Download
          </button>
          <button ref={close} type="button" className="btn-ghost !px-2" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="min-h-[50vh] flex-1 overflow-auto bg-slate-50 dark:bg-slate-950">
          {!canPreview(doc.mime) ? (
            <p className="p-6 text-sm">{ALLOWED_TYPES[doc.mime]} files cannot be shown here. Download it to open it in its own app.</p>
          ) : error ? (
            <p className="p-6 text-sm text-rose-700 dark:text-rose-300">The file could not be opened. Check your connection and try again.</p>
          ) : text !== null ? (
            <pre className="whitespace-pre-wrap break-words p-4 font-mono text-sm">{text}</pre>
          ) : !url ? (
            <LoadingState label="Opening file" />
          ) : doc.mime.startsWith('image/') ? (
            <img src={url} alt={doc.name} className="mx-auto max-h-[75vh] object-contain" />
          ) : (
            <iframe src={url} title={doc.name} className="h-[75vh] w-full" />
          )}
        </div>
      </div>
    </div>
  )
}

function EditDoc({ doc, units, onDone, save }: { doc: StudyDocument; units: UnitPlanData[]; onDone: () => void; save: (p: { name: string; unit: string | null; note: string; tags: string[] }) => Promise<unknown> }) {
  const [name, setName] = useState(doc.name)
  const [unit, setUnit] = useState(doc.unit ?? '')
  const [note, setNote] = useState(doc.note)
  const [tags, setTags] = useState(doc.tags.join(', '))
  const [error, setError] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    try {
      await save({ name, unit: unit || null, note, tags: cleanTags(tags.split(',')) })
      onDone()
    } catch {
      setError(true)
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2" aria-label={`Edit ${doc.name}`}>
      <label className="text-sm font-semibold">
        File name
        <input className="input mt-1" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="text-sm font-semibold">
        Unit
        <select className="input mt-1" value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="">No unit</option>
          {units.map((u) => (
            <option key={u.unit.id} value={u.unit.id}>
              {u.unit.code}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-semibold sm:col-span-2">
        Note
        <textarea className="input mt-1" rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <label className="text-sm font-semibold sm:col-span-2">
        Tags (separated by commas)
        <input className="input mt-1" value={tags} onChange={(e) => setTags(e.target.value)} />
      </label>
      {error && <p className="text-sm text-rose-700 sm:col-span-2 dark:text-rose-300">Could not save. Check your connection and try again.</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn-primary" type="submit">
          Save
        </button>
        <button className="btn-ghost" type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  )
}
