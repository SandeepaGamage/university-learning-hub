import { periodNameOf } from '@/content/period'
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui'
import { Icon, type IconName } from '@/components/Icon'
import { cleanTags, newId, progress, useProgress, type LibraryRef } from '@/features/progress/store'
import { useDates } from '@/features/preferences/preferences'
import { usePlannerData, type UnitPlanData } from '@/features/planner/usePlannerData'
import { useDocuments } from '@/features/library/documents'
import { FilesTab } from '@/features/library/FilesTab'
import { KIND_LABEL, hostOf, indexContent, libraryItems, matches, resolveRefs, safeUrl, type LibItem, type LibKind } from '@/features/library/library'

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'notes', label: 'Notes', icon: 'notes' },
  { id: 'saved', label: 'Saved', icon: 'bookmark' },
  { id: 'links', label: 'Links', icon: 'compare' },
  { id: 'files', label: 'Files', icon: 'download' },
  { id: 'mistakes', label: 'Mistakes', icon: 'redo' },
  { id: 'collections', label: 'Collections', icon: 'layers' },
] as const satisfies readonly { id: string; label: string; icon: IconName }[]
type Tab = (typeof TABS)[number]['id']

const KIND_ICON: Record<LibKind, IconName> = { lesson: 'book', question: 'quiz', note: 'notes', link: 'compare', mistake: 'redo', doc: 'download' }

/** My Resources: notes, saved lessons and questions, links, mistakes and collections in one place. */
export function Library() {
  const [params, setParams] = useSearchParams()
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview') as Tab
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })
  const state = useProgress()
  const data = usePlannerData()
  const [query, setQuery] = useState('')
  const [unit, setUnit] = useState('')
  const idx = useMemo(() => indexContent(data.units), [data.units])
  const docs = useDocuments()
  const docList = docs.list.data?.docs
  const all = useMemo(() => libraryItems(state, data.units, idx, docList), [state, data.units, idx, docList])
  const shown = all.filter((i) => matches(i, query, unit || null))
  const of = (k: LibKind | LibKind[]) => shown.filter((i) => (Array.isArray(k) ? k.includes(i.kind) : i.kind === k))
  const searching = !!query.trim() || !!unit

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="My Resources" title="My Resources">
        Everything you have kept, in one place: your notes, saved lessons and questions, useful links, questions to retry, and collections you make yourself.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[12rem] flex-1">
          <span className="sr-only">Search My Resources</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input !pl-9" type="search" placeholder="Search notes, saved items, links…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select className="input !w-auto" aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="">All units</option>
          {data.units.map((u) => (
            <option key={u.unit.id} value={u.unit.id}>
              {u.unit.code}
            </option>
          ))}
        </select>
      </div>

      <div role="tablist" aria-label="Sections" className="-mx-1 mb-5 flex gap-1 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const count = t.id === 'overview' ? null : t.id === 'collections' ? Object.keys(state.collections).length : t.id === 'saved' ? of(['lesson', 'question']).length : t.id === 'files' ? (docs.available ? of('doc').length : null) : of(t.id === 'notes' ? 'note' : t.id === 'links' ? 'link' : 'mistake').length
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${tab === t.id ? 'bg-accent-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
            >
              <Icon name={t.icon} className="h-4 w-4" /> {t.label}
              {count !== null && <span className={`tabular-nums ${tab === t.id ? 'text-white/80' : 'text-slate-400'}`}>{count}</span>}
            </button>
          )
        })}
      </div>

      {data.error ? (
        <ErrorState message="Your units could not be loaded, so saved lessons and questions cannot be shown right now." />
      ) : data.loading ? (
        <LoadingState />
      ) : (
        <div role="tabpanel">
          {tab === 'overview' && <Overview items={shown} highlights={Object.keys(state.highlights).length} collections={Object.keys(state.collections).length} onTab={setTab} searching={searching} />}
          {tab === 'notes' && <NotesByUnit items={of('note')} units={data.units} searching={searching} />}
          {tab === 'saved' && (
            <ItemList
              items={of(['lesson', 'question'])}
              empty={searching ? 'Nothing saved matches your search.' : 'Nothing saved yet. Press Bookmark on a lesson, or Save on a question, and it will appear here.'}
            />
          )}
          {tab === 'links' && <Links items={of('link')} units={data.units} searching={searching} />}
          {tab === 'files' && <FilesTab units={data.units} query={query} unitFilter={unit} openId={params.get('doc')} collect={(d) => <CollectButton refId={`doc:${d.id}`} title={d.name} />} />}
          {tab === 'mistakes' && <Mistakes items={of('mistake')} units={data.units} searching={searching} />}
          {tab === 'collections' && <Collections all={all} />}
        </div>
      )}
    </div>
  )
}

// ---- Overview ----

function Overview({ items, highlights, collections, onTab, searching }: { items: LibItem[]; highlights: number; collections: number; onTab: (t: Tab) => void; searching: boolean }) {
  const count = (k: LibKind) => items.filter((i) => i.kind === k).length
  const tiles: { label: string; value: number; tab: Tab | null; to?: string }[] = [
    { label: 'Notes', value: count('note'), tab: 'notes' },
    { label: 'Highlights', value: highlights, tab: null, to: '/notes' },
    { label: 'Saved lessons', value: count('lesson'), tab: 'saved' },
    { label: 'Saved questions', value: count('question'), tab: 'saved' },
    { label: 'Links', value: count('link'), tab: 'links' },
    { label: 'Files', value: count('doc'), tab: 'files' },
    { label: 'Questions to retry', value: count('mistake'), tab: 'mistakes' },
    { label: 'Collections', value: collections, tab: 'collections' },
  ]
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {tiles.map((t) => (
          <li key={t.label}>
            {t.to ? (
              <Link to={t.to} className="card block p-3 transition hover:shadow-md">
                <Tile label={t.label} value={t.value} />
              </Link>
            ) : (
              <button type="button" onClick={() => onTab(t.tab!)} className="card block w-full p-3 text-left transition hover:shadow-md">
                <Tile label={t.label} value={t.value} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <h2 className="mb-3 mt-6 font-bold">{searching ? 'Matching items' : 'Recently added or changed'}</h2>
      <ItemList items={items.slice(0, searching ? 50 : 8)} empty={searching ? 'Nothing matches your search.' : 'Your library is empty for now. Notes, bookmarks, saved questions and links will collect here as you study.'} />
    </>
  )
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <>
      <div className="text-2xl font-extrabold tabular-nums">{value}</div>
      <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
    </>
  )
}

// ---- Lists ----

function ItemList({ items, empty }: { items: LibItem[]; empty: string }) {
  if (!items.length) return <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">{empty}</p>
  return (
    <ul className="card divide-y divide-slate-100 dark:divide-slate-800">
      {items.map((i) => (
        <ItemRow key={`${i.kind}-${i.ref}`} i={i} />
      ))}
    </ul>
  )
}

function ItemRow({ i, onRemove, actions }: { i: LibItem; onRemove?: () => void; actions?: React.ReactNode }) {
  const dates = useDates()
  const body = (
    <>
      <span className="flex items-center gap-2">
        <span className="font-semibold">{i.title}</span>
        {i.external && <span className="text-xs text-slate-400">↗</span>}
      </span>
      <span className="block text-sm text-slate-600 dark:text-slate-400">{i.detail}</span>
    </>
  )
  return (
    <li className="flex items-start gap-3 p-3 sm:p-4">
      <Icon name={KIND_ICON[i.kind]} className="mt-1 h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
      <div className="min-w-0 flex-1">
        {i.external ? (
          <a href={i.to} target="_blank" rel="noopener noreferrer nofollow" className="block hover:text-accent-700 dark:hover:text-accent-300">
            {body}
          </a>
        ) : (
          <Link to={i.to} className="block hover:text-accent-700 dark:hover:text-accent-300">
            {body}
          </Link>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Badge>{KIND_LABEL[i.kind]}</Badge>
          {i.unitCode && <Badge tone="accent">{i.unitCode}</Badge>}
          {i.tags.map((t) => (
            <span key={t}>#{t}</span>
          ))}
          <span>{dates.date(i.at)}</span>
          {actions}
        </div>
      </div>
      {onRemove ? (
        <button type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={onRemove} aria-label={`Remove ${i.title} from this collection`}>
          <Icon name="x" className="h-4 w-4" />
        </button>
      ) : (
        <CollectButton refId={i.ref} title={i.title} />
      )}
    </li>
  )
}

/** Put an item in one or more collections, or start a new one. */
function CollectButton({ refId, title }: { refId: LibraryRef; title: string }) {
  const state = useProgress()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  const list = Object.entries(state.collections).sort(([, a], [, b]) => a.name.localeCompare(b.name))
  const inCount = list.filter(([, c]) => c.items.includes(refId)).length
  const create = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    progress.saveCollection(newId(), { name, description: '', items: [refId] })
    setName('')
  }
  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" className="btn-ghost !px-2 !py-1 text-xs" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} aria-label={`Add ${title} to a collection`}>
        <Icon name="layers" className="h-4 w-4" />
        <span className="hidden sm:inline">{inCount ? `In ${inCount}` : 'Collect'}</span>
      </button>
      {open && (
        <div id={id} className="glass-pop absolute right-0 top-full z-20 mt-1 w-64 rounded-2xl p-3">
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Collections</div>
          {list.length ? (
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {list.map(([cid, c]) => (
                <li key={cid}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
                    <input type="checkbox" checked={c.items.includes(refId)} onChange={() => progress.toggleInCollection(cid, refId)} />
                    {c.name}
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No collections yet.</p>
          )}
          <form onSubmit={create} className="mt-2 flex gap-1">
            <input className="input !py-1" placeholder="New collection" aria-label="New collection name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            <button className="btn-soft !px-2 !py-1 text-xs" type="submit">
              Add
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

// ---- Notes by unit and topic ----

function NotesByUnit({ items, units, searching }: { items: LibItem[]; units: UnitPlanData[]; searching: boolean }) {
  if (!items.length)
    return (
      <EmptyState icon="notes" title={searching ? 'No notes match' : 'No notes yet'}>
        <Link to="/notes" className="font-semibold text-accent-700 hover:underline dark:text-accent-300">
          Write a note
        </Link>{' '}
        or highlight text in any lesson.
      </EmptyState>
    )
  const groups = new Map<string, Map<string, LibItem[]>>()
  for (const i of items) {
    const u = i.unitCode ?? 'General'
    const unit = units.find((x) => x.unit.code === i.unitCode)
    const w = i.week ? `${unit ? periodNameOf(unit.unit, unit.weeks, i.week) : `Week ${i.week}`}: ${unit?.weeks.find((x) => x.number === i.week)?.shortTitle ?? ''}` : 'Whole unit'
    const g = groups.get(u) ?? new Map<string, LibItem[]>()
    g.set(w, [...(g.get(w) ?? []), i])
    groups.set(u, g)
  }
  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Grouped by unit and topic. To write or search with tags, open{' '}
        <Link to="/notes" className="font-semibold text-accent-700 hover:underline dark:text-accent-300">
          My notes
        </Link>
        .
      </p>
      {[...groups.entries()]
        .sort(([a], [b]) => (a === 'General' ? 1 : b === 'General' ? -1 : a.localeCompare(b)))
        .map(([u, weeks]) => (
          <section key={u} aria-label={u}>
            <h2 className="mb-2 font-bold">{u === 'General' ? 'Not linked to a unit' : u}</h2>
            <div className="space-y-3">
              {[...weeks.entries()]
                .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
                .map(([w, list]) => (
                  <div key={w}>
                    <h3 className="mb-1 text-sm font-semibold text-slate-500 dark:text-slate-400">{w}</h3>
                    <ItemList items={list} empty="" />
                  </div>
                ))}
            </div>
          </section>
        ))}
    </div>
  )
}

// ---- Mistakes ----

function Mistakes({ items, units, searching }: { items: LibItem[]; units: UnitPlanData[]; searching: boolean }) {
  if (!items.length)
    return <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">{searching ? 'No mistakes match your search.' : 'No questions to retry. When you get a question wrong, it waits here until you get it right.'}</p>
  const byUnit = new Map<string, LibItem[]>()
  for (const i of items) byUnit.set(i.unit ?? '', [...(byUnit.get(i.unit ?? '') ?? []), i])
  return (
    <div className="space-y-5">
      {[...byUnit.entries()].map(([uid, list]) => {
        const u = units.find((x) => x.unit.id === uid)
        const keys = list.map((i) => i.ref.slice('question:'.length))
        return (
          <section key={uid} aria-label={u?.unit.code ?? uid}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">
                {u?.unit.code} <span className="font-normal text-slate-500">· {list.length} to retry</span>
              </h2>
              {u && (
                <Link to={`/units/${u.unit.slug}/practice?keys=${keys.slice(0, 50).join(',')}&mode=retry`} className="btn-soft !py-1.5 text-sm">
                  <Icon name="redo" className="h-4 w-4" /> Retry {Math.min(50, keys.length)}
                </Link>
              )}
            </div>
            <ItemList items={list} empty="" />
          </section>
        )
      })}
    </div>
  )
}

// ---- Links ----

function Links({ items, units, searching }: { items: LibItem[]; units: UnitPlanData[]; searching: boolean }) {
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-slate-600 dark:text-slate-400">Web pages you want to come back to, such as readings, videos or practice sites.</p>
        {editing === null && (
          <button type="button" className="btn-primary shrink-0" onClick={() => setEditing('new')}>
            Add a link
          </button>
        )}
      </div>
      {editing === 'new' && <LinkForm units={units} onDone={() => setEditing(null)} />}
      {items.length ? (
        <ul className="card divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((i) => {
            const id = i.ref.slice('link:'.length)
            return editing === id ? (
              <li key={id} className="p-3">
                <LinkForm id={id} units={units} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <ItemRow
                key={id}
                i={i}
                actions={
                  <>
                    <button type="button" className="ml-2 font-semibold text-accent-700 hover:underline dark:text-accent-300" onClick={() => setEditing(id)} aria-label={`Edit link ${i.title}`}>
                      Edit
                    </button>
                    <button type="button" className="font-semibold text-rose-700 hover:underline dark:text-rose-300" onClick={() => progress.deleteLink(id)} aria-label={`Delete link ${i.title}`}>
                      Delete
                    </button>
                  </>
                }
              />
            )
          })}
        </ul>
      ) : (
        editing !== 'new' && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">{searching ? 'No links match your search.' : 'No links saved yet.'}</p>
      )}
    </div>
  )
}

function LinkForm({ id, units, onDone }: { id?: string; units: UnitPlanData[]; onDone: () => void }) {
  const existing = useProgress().links[id ?? '']
  const [url, setUrl] = useState(existing?.url ?? '')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [unit, setUnit] = useState(existing?.unit ?? '')
  const [note, setNote] = useState(existing?.note ?? '')
  const [tags, setTags] = useState(existing?.tags.join(', ') ?? '')
  const [error, setError] = useState<string | null>(null)
  const f = useId()
  const save = (e: FormEvent) => {
    e.preventDefault()
    const clean = safeUrl(url)
    if (!clean) return setError('Enter a full web address starting with https:// (or http://).')
    progress.saveLink(id ?? newId(), { url: clean, title: title.trim() || hostOf(clean), unit: unit || null, note, tags: cleanTags(tags.split(',')) })
    onDone()
  }
  return (
    <form onSubmit={save} className="card mb-3 grid gap-3 p-4 sm:grid-cols-2" aria-label={id ? 'Edit link' : 'Add a link'}>
      <label className="text-sm font-semibold sm:col-span-2">
        Web address
        <input id={`${f}-url`} className="input mt-1" type="url" inputMode="url" required placeholder="https://" value={url} onChange={(e) => (setUrl(e.target.value), setError(null))} aria-invalid={!!error} aria-describedby={error ? `${f}-err` : undefined} />
      </label>
      {error && (
        <p id={`${f}-err`} className="-mt-2 text-sm text-rose-700 sm:col-span-2 dark:text-rose-300">
          {error}
        </p>
      )}
      <label className="text-sm font-semibold">
        Title
        <input className="input mt-1" maxLength={200} placeholder="What is it?" value={title} onChange={(e) => setTitle(e.target.value)} />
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
        Note (optional)
        <textarea className="input mt-1" rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <label className="text-sm font-semibold sm:col-span-2">
        Tags (optional, separated by commas)
        <input className="input mt-1" value={tags} onChange={(e) => setTags(e.target.value)} />
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn-primary" type="submit">
          Save link
        </button>
        <button className="btn-ghost" type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  )
}

// ---- Collections ----

function Collections({ all }: { all: LibItem[] }) {
  const state = useProgress()
  const [open, setOpen] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [confirm, setConfirm] = useState<string | null>(null)
  const list = Object.entries(state.collections).sort(([, a], [, b]) => b.editedAt - a.editedAt)
  const create = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const id = newId()
    progress.saveCollection(id, { name, description: '', items: [] })
    setName('')
    setOpen(id)
  }
  const current = open ? state.collections[open] : null
  return (
    <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div>
        <form onSubmit={create} className="mb-3 flex gap-2">
          <input className="input" placeholder="New collection, e.g. Quiz 2 revision" aria-label="New collection name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="btn-primary shrink-0">
            Create
          </button>
        </form>
        {list.length ? (
          <ul className="space-y-1">
            {list.map(([id, c]) => (
              <li key={id}>
                <button
                  type="button"
                  aria-current={open === id}
                  onClick={() => setOpen(id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${open === id ? 'bg-accent-50 font-semibold text-accent-700 dark:bg-accent-900/40 dark:text-accent-200' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                >
                  <span className="truncate">{c.name}</span>
                  <span className="tabular-nums text-slate-400">{c.items.length}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-400">Collections group anything you keep, for example everything for one quiz. Create one, then press Collect next to any item.</p>
        )}
      </div>
      <div>
        {current && open ? (
          <section aria-label={current.name}>
            <CollectionHeader id={open} />
            {current.items.length ? (
              <ul className="card divide-y divide-slate-100 dark:divide-slate-800">
                {resolveRefs(current.items, all).map((x) =>
                  'missing' in x ? (
                    <li key={x.ref} className="flex items-center justify-between gap-3 p-3 text-sm text-slate-500">
                      <span>This item was deleted or is no longer available.</span>
                      <button type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={() => progress.toggleInCollection(open, x.ref)}>
                        Remove
                      </button>
                    </li>
                  ) : (
                    <ItemRow key={x.ref} i={x} onRemove={() => progress.toggleInCollection(open, x.ref)} />
                  ),
                )}
              </ul>
            ) : (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">Empty. Press Collect next to any note, saved item, link or mistake to add it here.</p>
            )}
            <div className="mt-4">
              {confirm === open ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  Delete this collection? The items in it stay in your library.
                  <button type="button" className="btn-primary !bg-rose-600 hover:!bg-rose-700" onClick={() => (progress.deleteCollection(open), setOpen(null), setConfirm(null))}>
                    Delete collection
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => setConfirm(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button type="button" className="btn-ghost text-sm text-rose-700 dark:text-rose-300" onClick={() => setConfirm(open)}>
                  Delete collection
                </button>
              )}
            </div>
          </section>
        ) : (
          list.length > 0 && <p className="text-sm text-slate-500">Choose a collection to see what is in it.</p>
        )}
      </div>
    </div>
  )
}

function CollectionHeader({ id }: { id: string }) {
  const c = useProgress().collections[id]
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(c.name)
  const [description, setDescription] = useState(c.description)
  useEffect(() => {
    setName(c.name)
    setDescription(c.description)
    setEditing(false)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps -- reset only when another collection opens
  if (editing)
    return (
      <form
        className="card mb-3 grid gap-2 p-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          progress.saveCollection(id, { ...c, name, description })
          setEditing(false)
        }}
      >
        <label className="text-sm font-semibold">
          Name
          <input className="input mt-1" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="text-sm font-semibold">
          Description
          <textarea className="input mt-1" rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="flex gap-2">
          <button className="btn-primary" type="submit">
            Save
          </button>
          <button className="btn-ghost" type="button" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
      </form>
    )
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold">{c.name}</h2>
        {c.description && <p className="text-sm text-slate-600 dark:text-slate-400">{c.description}</p>}
      </div>
      <button type="button" className="btn-ghost text-sm" onClick={() => setEditing(true)}>
        Rename
      </button>
    </div>
  )
}
