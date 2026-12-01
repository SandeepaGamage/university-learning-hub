import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import { contentRepo, useUnits } from '@/data/hooks'
import { blocksToText } from '@/content/blockText'
import type { Lesson, LessonSummary } from '@/content/schema/structure'
import { Badge, EmptyState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { newId, progress, useProgress, type Highlight, type Note } from '@/features/progress/store'
import { useDates } from '@/features/preferences/preferences'
import { squash } from '@/features/notes/anchor'
import { swatchOf } from '@/features/notes/colors'
import { NoteEditor } from '@/features/notes/NoteEditor'
import { HighlightEditor } from '@/features/notes/HighlightEditor'

type Kind = 'all' | 'notes' | 'highlights'
const KINDS: { id: Kind; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'notes', label: 'Notes' },
  { id: 'highlights', label: 'Highlights' },
]

/** All of the student's own notes and lesson highlights, with search and filters. */
export function Notes() {
  const state = useProgress()
  const units = useUnits()
  const dates = useDates()
  const [query, setQuery] = useState('')
  const [unit, setUnit] = useState('all')
  const [kind, setKind] = useState<Kind>('all')
  const [tag, setTag] = useState<string | null>(null)
  const [params] = useSearchParams()
  // "?note=<id>" opens that note straight away (links from My Resources).
  const [editing, setEditing] = useState<string | null>(() => params.get('note'))

  const unitList = units.data ?? []
  const unitById = new Map(unitList.map((u) => [u.id, u]))
  const highlightUnits = [...new Set(Object.values(state.highlights).map((h) => h.unit).filter(Boolean) as string[])]
  const lessonUnits = [...new Set([...highlightUnits, ...(Object.values(state.notes).map((n) => (n.lesson ? n.unit : null)).filter(Boolean) as string[])])]
  // Lesson titles for links, and the current lessons to check whether highlighted words are still there.
  const summaries = useQueries({ queries: lessonUnits.map((id) => ({ queryKey: ['lessons', id], queryFn: () => contentRepo.listLessons(id) })) })
  const full = useQueries({ queries: highlightUnits.map((id) => ({ queryKey: ['fullLessons', id], queryFn: () => contentRepo.listFullLessons(id) })) })
  const titles = new Map<string, LessonSummary>()
  for (const q of summaries) for (const l of q.data ?? []) titles.set(l.key, l)
  const lessonsLoaded = full.every((q) => !q.isLoading)
  const currentLessons = new Map<string, Lesson>()
  for (const q of full) for (const l of q.data ?? []) currentLessons.set(l.key, l)
  /** Whether a highlight's words are still in the current lesson (always true for the same version). */
  const stillThere = (h: Highlight) => {
    if (!lessonsLoaded) return true
    const l = currentLessons.get(h.lesson)
    if (!l) return false
    return l.version === h.version || plainText(l).includes(squash(h.quote))
  }

  const q = query.trim().toLowerCase()
  const matches = (...parts: (string | undefined)[]) => !q || parts.some((p) => p?.toLowerCase().includes(q))
  const inUnit = (u: string | null) => unit === 'all' || u === unit

  const notes = Object.entries(state.notes)
    .filter(([, n]) => inUnit(n.unit) && (!tag || n.tags.includes(tag)) && matches(n.title, n.body, n.tags.join(' '), n.lesson ? titles.get(n.lesson)?.title : undefined))
    .sort(([, a], [, b]) => Number(b.pinned) - Number(a.pinned) || b.editedAt - a.editedAt)
  const highlights = Object.entries(state.highlights)
    .filter(([, h]) => inUnit(h.unit) && !tag && matches(h.quote, h.note, titles.get(h.lesson)?.title))
    .sort(([, a], [, b]) => b.editedAt - a.editedAt)
  const byLesson = new Map<string, [string, Highlight][]>()
  for (const e of highlights) byLesson.set(e[1].lesson, [...(byLesson.get(e[1].lesson) ?? []), e])

  const allTags = [...new Set(Object.values(state.notes).flatMap((n) => n.tags))].sort()
  const usedUnits = unitList.filter((u) => Object.values(state.notes).some((n) => n.unit === u.id) || Object.values(state.highlights).some((h) => h.unit === u.id))
  const nothingYet = Object.keys(state.notes).length === 0 && Object.keys(state.highlights).length === 0
  const showNotes = kind !== 'highlights'
  const showHighlights = kind !== 'notes'
  const lessonLink = (key: string, u: string | null) => {
    const slug = u ? unitById.get(u)?.slug : undefined
    return slug ? `/units/${slug}/lessons/${key}` : null
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader
        eyebrow="My notes"
        title="Notes and highlights"
        actions={
          editing !== 'new' && (
            <button type="button" className="btn-primary" onClick={() => setEditing('new')}>
              <Icon name="notes" className="h-4 w-4" /> New note
            </button>
          )
        }
      >
        Your own notes, and the words you highlighted in lessons. They are private to you and saved to your account.
      </PageHeader>

      {editing === 'new' && (
        <div className="card mb-6 p-5">
          <NoteEditor
            units={unitList}
            initial={{ unit: unit === 'all' ? null : unit, lesson: null, title: '', body: '', tags: [], pinned: false }}
            onCancel={() => setEditing(null)}
            onSave={(n) => {
              progress.saveNote(newId(), n)
              setEditing(null)
            }}
          />
        </div>
      )}

      {nothingYet ? (
        editing !== 'new' && (
          <EmptyState title="No notes yet" icon="notes">
            Open any lesson and select some words to highlight them or add a note, or press New note to write your own.
          </EmptyState>
        )
      ) : (
        <>
          <div className="mb-5 space-y-3">
            <label className="relative block">
              <span className="sr-only">Search my notes</span>
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input type="search" className="input !pl-9" placeholder="Search my notes and highlights" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
              {KINDS.map((k) => (
                <Chip key={k.id} on={kind === k.id} onClick={() => setKind(k.id)}>
                  {k.label}
                </Chip>
              ))}
              {usedUnits.length > 0 && <span className="mx-1 w-px self-stretch bg-slate-200 dark:bg-slate-700" aria-hidden="true" />}
              {usedUnits.length > 0 && (
                <Chip on={unit === 'all'} onClick={() => setUnit('all')}>
                  All units
                </Chip>
              )}
              {usedUnits.map((u) => (
                <Chip key={u.id} on={unit === u.id} onClick={() => setUnit(u.id)}>
                  {u.code}
                </Chip>
              ))}
            </div>
            {allTags.length > 0 && showNotes && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by tag">
                {allTags.map((t) => (
                  <Chip key={t} small on={tag === t} onClick={() => setTag(tag === t ? null : t)}>
                    #{t}
                  </Chip>
                ))}
              </div>
            )}
          </div>

          {showNotes && (
            <section aria-labelledby="notes-heading" className="mb-8">
              <h2 id="notes-heading" className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Notes ({notes.length})
              </h2>
              {notes.length === 0 ? (
                <p className="text-sm text-slate-500">{Object.keys(state.notes).length ? 'No notes match.' : 'No notes yet. Press New note to write one.'}</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {notes.map(([id, n]) =>
                    editing === id ? (
                      <li key={id} className="card p-4 sm:col-span-2">
                        <NoteEditor
                          units={unitList}
                          lockUnit={!!n.lesson}
                          initial={n}
                          onCancel={() => setEditing(null)}
                          onSave={(d) => {
                            progress.saveNote(id, d)
                            setEditing(null)
                          }}
                          onDelete={() => {
                            progress.deleteNote(id)
                            setEditing(null)
                          }}
                        />
                      </li>
                    ) : (
                      <NoteCard
                        key={id}
                        note={n}
                        unitCode={n.unit ? unitById.get(n.unit)?.code : undefined}
                        lesson={n.lesson ? { title: titles.get(n.lesson)?.title ?? 'Open lesson', href: lessonLink(n.lesson, n.unit) } : null}
                        date={dates.date(n.editedAt)}
                        onEdit={() => setEditing(id)}
                        onTag={setTag}
                      />
                    ),
                  )}
                </ul>
              )}
            </section>
          )}

          {showHighlights && !tag && (
            <section aria-labelledby="hl-heading">
              <h2 id="hl-heading" className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Highlights ({highlights.length})
              </h2>
              {highlights.length === 0 ? (
                <p className="text-sm text-slate-500">{Object.keys(state.highlights).length ? 'No highlights match.' : 'No highlights yet. Select words in any lesson to highlight them.'}</p>
              ) : (
                <div className="space-y-4">
                  {[...byLesson].map(([key, items]) => {
                    const href = lessonLink(key, items[0][1].unit)
                    const title = titles.get(key)?.title ?? key
                    const code = items[0][1].unit ? unitById.get(items[0][1].unit!)?.code : undefined
                    return (
                      <div key={key} className="card p-4">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          {code && <Badge tone="accent">{code}</Badge>}
                          {href ? (
                            <Link to={href} className="font-bold hover:text-accent-700 dark:hover:text-accent-300">
                              {title}
                            </Link>
                          ) : (
                            <span className="font-bold">{title}</span>
                          )}
                        </div>
                        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                          {items.map(([id, h]) =>
                            editing === id ? (
                              <li key={id} className="py-3">
                                <HighlightEditor
                                  quote={h.quote}
                                  color={h.color}
                                  note={h.note}
                                  onCancel={() => setEditing(null)}
                                  onSave={(color, note) => {
                                    progress.saveHighlight(id, { ...h, color, note })
                                    setEditing(null)
                                  }}
                                  onDelete={() => {
                                    progress.deleteHighlight(id)
                                    setEditing(null)
                                  }}
                                />
                              </li>
                            ) : (
                              <li key={id} className="flex items-start gap-3 py-3">
                                <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${swatchOf(h.color)}`} aria-hidden="true" />
                                <div className="min-w-0 flex-1 text-sm">
                                  <div className="line-clamp-4">"{h.quote}"</div>
                                  {h.note && <div className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-400">{h.note}</div>}
                                  {!stillThere(h) && (
                                    <div className="mt-1">
                                      <Badge tone="amber">Text changed: these words are no longer in the lesson</Badge>
                                    </div>
                                  )}
                                </div>
                                <button type="button" className="btn-ghost shrink-0 !px-2.5 !py-1" onClick={() => setEditing(id)} aria-label={`Edit highlight: ${h.quote.slice(0, 60)}`}>
                                  Edit
                                </button>
                              </li>
                            ),
                          )}
                        </ul>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}

function Chip({ on, onClick, children, small = false }: { on: boolean; onClick: () => void; children: React.ReactNode; small?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full border font-semibold transition ${small ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1.5 text-sm'} ${on ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200' : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'}`}
    >
      {children}
    </button>
  )
}

function NoteCard({ note, unitCode, lesson, date, onEdit, onTag }: { note: Note; unitCode?: string; lesson: { title: string; href: string | null } | null; date: string; onEdit: () => void; onTag: (t: string) => void }) {
  return (
    <li className="card flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 break-words font-bold">
          {note.pinned && <span className="sr-only">Pinned: </span>}
          {note.pinned && <Icon name="flag" className="mr-1 inline h-4 w-4 text-amber-500" />}
          {note.title}
        </h3>
        <button type="button" className="btn-ghost shrink-0 !px-2.5 !py-1" onClick={onEdit} aria-label={`Edit note: ${note.title}`}>
          Edit
        </button>
      </div>
      {note.body && <p className="mt-1 line-clamp-6 whitespace-pre-line break-words text-sm text-slate-600 dark:text-slate-400">{note.body}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-xs">
        {unitCode && <Badge tone="accent">{unitCode}</Badge>}
        {lesson &&
          (lesson.href ? (
            <Link to={lesson.href} className="font-semibold text-accent-700 hover:underline dark:text-accent-300">
              {lesson.title}
            </Link>
          ) : (
            <span>{lesson.title}</span>
          ))}
        {note.tags.map((t) => (
          <button key={t} type="button" onClick={() => onTag(t)} className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300">
            #{t}
          </button>
        ))}
        <span className="text-slate-500">{date}</span>
      </div>
    </li>
  )
}

const plainCache = new WeakMap<Lesson, string>()
function plainText(l: Lesson) {
  let t = plainCache.get(l)
  if (t === undefined) plainCache.set(l, (t = squash(blocksToText(l.blocks))))
  return t
}
