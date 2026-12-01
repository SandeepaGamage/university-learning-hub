/** The admin review screen: see what Claude has drafted, check every change, and approve or send it back. */
import { useMemo, useState, type ReactNode } from 'react'
import { Link, Outlet, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Block } from '@/content/schema/blocks'
import type { Question } from '@/content/schema/questions'
import { useAuth } from '@/features/auth/auth'
import { adminApi, type Change, type Release, type ReleaseStatus } from '@/features/admin/api'
import type { Plan } from '@/features/admin/plan'
import { Blocks } from '@/features/lesson/BlockRenderer'
import { QuestionCard } from '@/features/quiz/QuestionCard'
import { blocksToText } from '@/content/blockText'
import { Badge, Callout, EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'

type Api = ReturnType<typeof adminApi>
const useApi = () => useOutletContext<Api>()

export const STATUS: Record<ReleaseStatus, [string, 'amber' | 'sky' | 'rose' | 'green' | 'slate']> = {
  draft: ['Not sent for review', 'slate'],
  in_review: ['Waiting for your review', 'amber'],
  changes_requested: ['Changes requested', 'sky'],
  published: ['Published', 'green'],
  rejected: ['Rejected', 'rose'],
  failed: ['Publishing failed', 'rose'],
}
const ACTION: Record<Change['action'], [string, 'green' | 'sky' | 'rose']> = { add: ['New', 'green'], update: ['Changed', 'sky'], remove: ['Removed', 'rose'] }
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '')

/** Only admins get past this. Everyone else sees why. */
export function AdminGate() {
  const { configured, loading, session, profile, client } = useAuth()
  const api = useMemo(() => (client ? adminApi(client) : null), [client])
  let block: ReactNode = null
  if (!configured) block = <Callout variant="info">Accounts are not switched on in this copy of the site, so there is nothing to review here.</Callout>
  else if (loading || (session && !profile)) return <LoadingState />
  else if (!session)
    block = (
      <Callout variant="info">
        <Link to="/account" className="font-semibold underline">
          Sign in
        </Link>{' '}
        with your admin account to review content.
      </Callout>
    )
  else if (profile?.role !== 'admin') block = <Callout variant="warn">This area is only for the site admin.</Callout>
  return <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">{block ? <><PageHeader eyebrow="Admin" title="Content review" />{block}</> : <Outlet context={api} />}</div>
}

export function AdminHome() {
  const api = useApi()
  const releases = useQuery({ queryKey: ['admin', 'releases'], queryFn: () => api.releases() })
  const waiting = releases.data?.filter((r) => r.status === 'in_review') ?? []
  return (
    <div>
      <PageHeader eyebrow="Admin" title="Content review">
        Claude prepares content changes as releases. Nothing reaches students until you open a release, check it and press Publish. Student progress is never changed by publishing.
      </PageHeader>
      {waiting.length > 0 && (
        <Callout variant="warn" title={`${waiting.length} release${waiting.length === 1 ? '' : 's'} waiting for your review`}>
          <p>Open each one below to check the changes.</p>
        </Callout>
      )}
      <StageCard />
      <h2 className="mb-3 mt-8 text-lg font-bold">Releases</h2>
      {releases.isLoading && <LoadingState />}
      {releases.isError && <ErrorState message={(releases.error as Error).message} onRetry={() => releases.refetch()} />}
      {releases.data?.length === 0 && <EmptyState title="No releases yet">Releases Claude prepares appear here.</EmptyState>}
      <ul className="grid gap-3">
        {releases.data?.map((r) => (
          <li key={r.id}>
            <Link to={`/admin/releases/${r.id}`} className="card flex flex-wrap items-center gap-3 p-4 transition hover:border-accent-300">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{r.title}</span>
                <span className="text-sm text-slate-500">
                  {r.unit_id?.toUpperCase() ?? 'Several units'} · revision {r.revision} · {when(r.submitted_at ?? r.created_at)}
                </span>
              </span>
              <CountBadges counts={r.counts} />
              <Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge>
              <Icon name="chevron" className="h-5 w-5 text-slate-400" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CountBadges({ counts }: { counts: Record<string, unknown> }) {
  const t = { add: 0, update: 0, remove: 0 }
  for (const c of Object.values(counts ?? {})) if (c && typeof c === 'object') for (const k of ['add', 'update', 'remove'] as const) t[k] += Number((c as Record<string, number>)[k] ?? 0)
  if (!t.add && !t.update && !t.remove) return null
  return (
    <span className="flex gap-1 text-xs">
      {t.add > 0 && <Badge tone="green">{t.add} new</Badge>}
      {t.update > 0 && <Badge tone="sky">{t.update} changed</Badge>}
      {t.remove > 0 && <Badge tone="rose">{t.remove} removed</Badge>}
    </span>
  )
}

/** Compare the content files that ship with the site against what is live, and stage the differences. */
function StageCard() {
  const api = useApi()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [plan, setPlan] = useState<Plan | null>(null)
  const [title, setTitle] = useState('')
  const [progress, setProgress] = useState<[number, number] | null>(null)
  const check = useMutation({ mutationFn: () => api.plan(), onSuccess: setPlan })
  const stage = useMutation({
    mutationFn: () => api.stage(plan!, title.trim() || 'Content update from the site files', 'Staged from the content files that ship with the site, after they were reviewed in a pull request.', (d, t) => setProgress([d, t])),
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      navigate(`/admin/releases/${id}`)
    },
  })
  const total = plan?.items.length ?? 0
  return (
    <section className="card p-5" aria-labelledby="stage-heading">
      <h2 id="stage-heading" className="flex items-center gap-2 font-bold">
        <Icon name="layers" className="h-5 w-5 text-accent-600" /> Bring in content changes
      </h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        When Claude updates lessons or questions, the new content is first merged into the site's code. This checks that content against what students see now and prepares a release with only the differences, for you to review. It does not publish anything.
      </p>
      {!plan ? (
        <button type="button" className="btn-soft mt-3" onClick={() => check.mutate()} disabled={check.isPending}>
          <Icon name="search" className="h-4 w-4" /> {check.isPending ? 'Comparing…' : 'Check for changes'}
        </button>
      ) : total === 0 ? (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">Everything is up to date. {plan.unchanged} items match what students see.</p>
      ) : (
        <div className="mt-3 space-y-3">
          <ul className="grid gap-2 sm:grid-cols-2">
            {Object.entries(plan.counts).map(([unit, c]) => (
              <li key={unit} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-800">
                <span className="font-semibold">{unit.toUpperCase()}</span>
                <CountBadges counts={{ [unit]: c }} />
              </li>
            ))}
          </ul>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Release name</span>
            <input className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. ACC100 Week 3 corrections" />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn-primary" onClick={() => stage.mutate()} disabled={stage.isPending}>
              {stage.isPending ? `Uploading ${progress?.[0] ?? 0} of ${total}…` : `Prepare release with ${total} change${total === 1 ? '' : 's'}`}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setPlan(null)} disabled={stage.isPending}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {(check.error || stage.error) && (
        <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          {((check.error || stage.error) as Error).message}
        </p>
      )}
    </section>
  )
}

export function AdminRelease() {
  const api = useApi()
  const { id = '' } = useParams()
  const qc = useQueryClient()
  const release = useQuery({ queryKey: ['admin', 'release', id], queryFn: () => api.release(id) })
  const changes = useQuery({ queryKey: ['admin', 'changes', id], queryFn: () => api.changes(id) })
  const notes = useQuery({ queryKey: ['admin', 'notes', id], queryFn: () => api.notes(id) })
  const audit = useQuery({ queryKey: ['admin', 'audit', id], queryFn: () => api.audit(id) })
  const [unit, setUnit] = useState('all')
  const [kind, setKind] = useState('all')
  const [action, setAction] = useState('all')
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })

  if (release.isLoading || changes.isLoading) return <LoadingState label="Loading release" />
  if (release.isError) return <ErrorState message={(release.error as Error).message} />
  const r = release.data!
  const all = changes.data ?? []
  const shown = all.filter((c) => (unit === 'all' || c.unit_id === unit) && (kind === 'all' || c.kind === kind) && (action === 'all' || c.action === action))
  const units = [...new Set(all.map((c) => c.unit_id))]

  return (
    <div>
      <Link to="/admin" className="text-sm text-slate-500 hover:text-accent-700">
        ← All releases
      </Link>
      <PageHeader eyebrow={`Release · revision ${r.revision}`} title={r.title} actions={<Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge>}>
        {r.description}
      </PageHeader>
      {r.status === 'failed' && (
        <Callout variant="warn" title="Publishing failed, so nothing changed for students">
          <p>{r.failure_reason}</p>
        </Callout>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Filter label="Unit" value={unit} onChange={setUnit} options={[['all', 'All units'], ...units.map((u) => [u, u.toUpperCase()] as [string, string])]} />
            <Filter label="Type" value={kind} onChange={setKind} options={[['all', 'All types'], ['unit', 'Units'], ['quiz', 'Quizzes'], ['week', 'Weeks'], ['lesson', 'Lessons'], ['question', 'Questions']]} />
            <Filter label="Change" value={action} onChange={setAction} options={[['all', 'All changes'], ['add', 'New'], ['update', 'Changed'], ['remove', 'Removed']]} />
            <span className="text-sm text-slate-500">
              {shown.length} of {all.length}
            </span>
          </div>
          <ShownList changes={shown} releaseId={id} canNote={r.status === 'in_review'} onNote={refresh} />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {r.status === 'in_review' && <Decision release={r} onDone={refresh} />}
          {r.status === 'draft' && <AbandonDraft release={r} onDone={refresh} />}
          <section className="card p-5">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-500">Notes</h2>
            {(notes.data ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">No notes yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {notes.data!.map((n) => (
                  <li key={n.id} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                    {n.content_items?.key && <div className="font-mono text-xs text-slate-500">{n.content_items.key}</div>}
                    <div className="whitespace-pre-line">{n.body}</div>
                    <div className="mt-1 text-xs text-slate-500">{when(n.created_at)}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card p-5">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-500">History</h2>
            <ol className="space-y-1 text-sm">
              {audit.data?.map((a) => (
                <li key={a.id}>
                  <span className="text-slate-500">{when(a.at)}</span> · {a.action.replace(/_/g, ' ')} <span className="text-slate-500">by {a.actor_label}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select className="input !w-auto" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  )
}

function ShownList({ changes, releaseId, canNote, onNote }: { changes: Change[]; releaseId: string; canNote: boolean; onNote: () => void }) {
  const [limit, setLimit] = useState(50)
  return (
    <>
      <ul className="grid gap-2">
        {changes.slice(0, limit).map((c) => (
          <ChangeRow key={c.item_key} c={c} releaseId={releaseId} canNote={canNote} onNote={onNote} />
        ))}
      </ul>
      {changes.length > limit && (
        <button type="button" className="btn-soft mt-3" onClick={() => setLimit((n) => n + 100)}>
          Show more ({changes.length - limit} left)
        </button>
      )}
    </>
  )
}

const titleOf = (c: Change) => {
  const b = (c.new_body ?? c.old_body ?? {}) as Record<string, unknown>
  return String(b.title ?? b.prompt ?? b.name ?? c.item_key)
}

function ChangeRow({ c, releaseId, canNote, onNote }: { c: Change; releaseId: string; canNote: boolean; onNote: () => void }) {
  const api = useApi()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'new' | 'old' | 'diff'>(c.action === 'update' ? 'diff' : c.action === 'remove' ? 'old' : 'new')
  const [note, setNote] = useState('')
  const save = useMutation({ mutationFn: () => api.addNote(releaseId, note.trim(), c.item_key), onSuccess: () => (setNote(''), onNote()) })
  const body = view === 'old' ? c.old_body : c.new_body
  return (
    <li className="card overflow-hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <Badge tone={ACTION[c.action][1]}>{ACTION[c.action][0]}</Badge>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{titleOf(c).replace(/[*_`]/g, '')}</span>
          <span className="font-mono text-xs text-slate-500">
            {c.item_key} · {c.kind}
            {c.new_version ? ` · v${c.new_version}` : ''}
            {c.change_size === 'major' && c.action === 'update' ? ' · major change' : ''}
          </span>
        </span>
        <Icon name="down" className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          {c.action === 'update' && (
            <div className="mb-3 flex gap-1" role="tablist">
              {(['diff', 'new', 'old'] as const).map((v) => (
                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-lg px-3 py-1 text-sm font-medium ${view === v ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}>
                  {{ diff: 'What changed', new: 'New version', old: 'Current version' }[v]}
                </button>
              ))}
            </div>
          )}
          {view === 'diff' ? <FieldDiff before={c.old_body ?? {}} after={c.new_body ?? {}} /> : <Preview c={c} body={body} />}
          {canNote && (
            <form
              className="mt-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (note.trim()) save.mutate()
              }}
            >
              <input className="input" placeholder="Note for Claude about this item (optional)" value={note} onChange={(e) => setNote(e.target.value)} aria-label={`Note about ${c.item_key}`} />
              <button type="submit" className="btn-soft shrink-0" disabled={!note.trim() || save.isPending}>
                Add note
              </button>
            </form>
          )}
        </div>
      )}
    </li>
  )
}

/** How a student will see it. */
function Preview({ c, body }: { c: Change; body: Record<string, unknown> | null }) {
  if (!body) return <p className="text-sm text-slate-500">Nothing to show.</p>
  if (c.kind === 'lesson' && Array.isArray(body.blocks))
    return (
      <div className="prose-lesson max-h-[70vh] overflow-y-auto rounded-lg border border-slate-200 p-4 dark:border-slate-800">
        <Blocks blocks={body.blocks as Block[]} />
      </div>
    )
  if (c.kind === 'question') return <QuestionCard key={c.item_key + JSON.stringify(body).length} q={{ ...(body as unknown as Question), key: c.item_key, week: c.week_number ?? undefined }} />
  return <pre className="max-h-[60vh] overflow-auto rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900">{JSON.stringify(body, null, 2)}</pre>
}

const asText = (v: unknown): string =>
  v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) && v.every((b) => b && typeof b === 'object' && 'type' in b) ? blocksToText(v as Block[]) : JSON.stringify(v, null, 1)

/** Field by field: only the parts that changed, before and after. */
export function FieldDiff({ before, after }: { before: Record<string, unknown>; after: Record<string, unknown> }) {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
  if (!keys.length) return <p className="text-sm text-slate-500">No visible differences.</p>
  return (
    <dl className="space-y-3 text-sm">
      {keys.map((k) => (
        <div key={k}>
          <dt className="mb-1 font-mono text-xs font-semibold text-slate-500">{k}</dt>
          <dd className="grid gap-2 md:grid-cols-2">
            <div className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-rose-50 px-3 py-2 dark:bg-rose-950/30">
              <span className="text-xs font-bold uppercase text-rose-700 dark:text-rose-300">Before</span>
              <div>{asText(before[k]) || <em className="text-slate-500">(none)</em>}</div>
            </div>
            <div className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-emerald-50 px-3 py-2 dark:bg-emerald-950/30">
              <span className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">After</span>
              <div>{asText(after[k]) || <em className="text-slate-500">(none)</em>}</div>
            </div>
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Decision({ release, onDone }: { release: Release; onDone: () => void }) {
  const api = useApi()
  const [checked, setChecked] = useState(false)
  const [note, setNote] = useState('')
  const [result, setResult] = useState<string | null>(null)
  const publish = useMutation({
    mutationFn: () => api.publish(release.id),
    onSuccess: (r) => {
      setResult(r.ok ? `Published: ${r.added ?? 0} new, ${r.updated ?? 0} changed, ${r.removed ?? 0} removed.` : `Publishing failed and nothing changed: ${r.error}`)
      onDone()
    },
  })
  const send = useMutation({ mutationFn: () => api.requestChanges(release.id, note.trim()), onSuccess: onDone })
  const reject = useMutation({ mutationFn: () => api.reject(release.id, note.trim()), onSuccess: onDone })
  const err = (publish.error || send.error || reject.error) as Error | null
  const busy = publish.isPending || send.isPending || reject.isPending
  return (
    <section className="card p-5" aria-labelledby="decide">
      <h2 id="decide" className="font-bold">
        Your decision
      </h2>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>I have checked these changes and they are ready for students.</span>
      </label>
      <button type="button" className="btn-primary mt-3 w-full justify-center" disabled={!checked || busy} onClick={() => publish.mutate()}>
        <Icon name="check" className="h-4 w-4" /> {publish.isPending ? 'Publishing…' : 'Publish'}
      </button>
      <p className="mt-2 text-xs text-slate-500">Publishing updates content for students straight away. Their progress, scores and bookmarks are kept.</p>
      <hr className="my-4 border-slate-200 dark:border-slate-800" />
      <label className="block text-sm">
        <span className="mb-1 block font-semibold">Or send it back</span>
        <textarea className="input min-h-[80px]" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What should Claude change?" />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-soft" disabled={!note.trim() || busy} onClick={() => send.mutate()}>
          Request changes
        </button>
        <button type="button" className="btn-ghost text-rose-700" disabled={busy} onClick={() => reject.mutate()}>
          Reject
        </button>
      </div>
      {result && (
        <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          {result}
        </p>
      )}
      {err && (
        <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          {err.message}
        </p>
      )}
    </section>
  )
}

function AbandonDraft({ release, onDone }: { release: Release; onDone: () => void }) {
  const api = useApi()
  const m = useMutation({ mutationFn: () => api.abandon(release.id), onSuccess: onDone })
  return (
    <section className="card p-5">
      <p className="text-sm text-slate-600 dark:text-slate-400">This draft was never sent for review, so nothing in it can be published. If an upload was interrupted, discard it and prepare it again.</p>
      <button type="button" className="btn-ghost mt-3 text-rose-700" onClick={() => m.mutate()} disabled={m.isPending}>
        Discard draft
      </button>
    </section>
  )
}
