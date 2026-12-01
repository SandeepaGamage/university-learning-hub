import { useSyncExternalStore } from 'react'
import type { CardSchedule, Rating } from '@/features/review/scheduler'

/**
 * Study progress, saved on this device first so everything works offline and without an account.
 * Every change is also written to an outbox of small "actions"; when the student is signed in, the
 * sync engine (features/sync) sends them to their account and pulls back what other devices saved.
 */
export interface FocusRecord {
  id: string
  unitId: string | null
  label: string | null
  startedAt: number
  endedAt: number
  plannedSeconds: number
  focusedSeconds: number
  completed: boolean
}

export interface Attempt {
  id: string
  unitId: string
  mode: string
  title: string
  score: number
  total: number
  finishedAt: number
}

/** One flashcard answer. `day` is the calendar day in the student's time zone. */
export interface ReviewRecord {
  id: string
  key: string
  rating: Rating
  at: number
  day: string
}
export interface PersonalDeck {
  name: string
  unit: string | null
  createdAt: number
}
export interface PersonalCard {
  deck: string
  front: string
  back: string
  createdAt: number
}

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink' | 'none'
/** A student's own note. Plain text only. */
export interface Note {
  unit: string | null
  /** The lesson it belongs to, if any. */
  lesson: string | null
  title: string
  body: string
  tags: string[]
  pinned: boolean
  createdAt: number
  editedAt: number
}
/**
 * Highlighted words in a lesson. The place is remembered by quoting the words with a little text
 * before and after, plus the lesson version, so it can be found again after the lesson changes.
 */
export interface Highlight {
  unit: string | null
  lesson: string
  version: number
  /** Top-level block the highlight starts in, and its position in the lesson text (hints only). */
  block: number
  pos: number
  quote: string
  prefix: string
  suffix: string
  color: HighlightColor
  note: string
  createdAt: number
  editedAt: number
}

export type AssessmentKind = 'quiz' | 'test' | 'exam' | 'assignment' | 'presentation' | 'other'
/** A quiz, exam or assignment date the student added. */
export interface Assessment {
  unit: string
  /** The unit quiz it matches, e.g. "eco100.q1". */
  quiz: string | null
  title: string
  kind: AssessmentKind
  /** When it is due (ms). */
  due: number
  /** Which weeks or topics it covers. */
  weeks: number[]
  weight: number | null
  notes: string
  completed: boolean
  editedAt: number
}
export type PlanKind = 'lesson' | 'practice' | 'flashcards' | 'review' | 'custom'
/** One task in the study plan. */
export interface PlanItem {
  /** Calendar day in the student's time zone. */
  day: string
  unit: string | null
  assessment: string | null
  kind: PlanKind
  /** A lesson key, or a week number for practice. */
  target: string | null
  title: string
  minutes: number
  status: 'todo' | 'done' | 'skipped'
  /** Planner tasks may be replaced when the plan is made again; the student's own never are. */
  source: 'auto' | 'manual'
  position: number
  editedAt: number
}

/** A web page saved to the library. */
export interface SavedLink {
  unit: string | null
  url: string
  title: string
  note: string
  tags: string[]
  createdAt: number
  editedAt: number
}
/** A reference to something in the library: "lesson:<key>", "question:<key>", "note:<id>", "link:<id>" or "doc:<id>". */
export type LibraryRef = `${'lesson' | 'question' | 'note' | 'link' | 'doc'}:${string}`
/** A named group of library items. It holds references, never copies. */
export interface Collection {
  name: string
  description: string
  items: LibraryRef[]
  createdAt: number
  editedAt: number
}

export type GoalKind = 'any' | 'minutes' | 'questions' | 'cards' | 'lessons'
/** A daily study goal, in force from `day` (in the student's time zone) until the next change. */
export interface Goal {
  day: string
  kind: GoalKind
  target: number
}

export interface ProgressState {
  v: 1
  /** Last answer to each question, by question key. */
  answers: Record<string, { correct: boolean; at: number }>
  /** Questions answered wrong and not yet answered right since. */
  mistakes: Record<string, number>
  lessons: Record<string, { status: 'in_progress' | 'completed'; lastOpened: number; completedAt?: number }>
  bookmarks: Record<string, number>
  cards: Record<string, 'known' | 'learning'>
  attempts: Attempt[]
  focus: FocusRecord[]
  /** Spaced-repetition schedule per card key (built-in keys, or "p.<id>" for the student's own cards). */
  schedules: Record<string, CardSchedule>
  /** Recent flashcard answers, newest first. */
  reviews: ReviewRecord[]
  decks: Record<string, PersonalDeck>
  pcards: Record<string, PersonalCard>
  notes: Record<string, Note>
  highlights: Record<string, Highlight>
  assessments: Record<string, Assessment>
  plan: Record<string, PlanItem>
  /** Every change of daily goal, oldest first. */
  goals: Goal[]
  links: Record<string, SavedLink>
  collections: Record<string, Collection>
}

/** One change, as sent to the database's apply_progress_ops function. */
export type ProgressOp = { id: string; at: string; key?: string } & (
  | { type: 'lesson_open'; key: string }
  | { type: 'lesson_complete'; key: string; done: boolean }
  | { type: 'bookmark'; key: string; on: boolean }
  | { type: 'card'; key: string; unit: string; status: 'known' | 'learning' | null }
  | { type: 'answer'; key: string; attemptId: string; unit: string; mode: string; title: string; correct: boolean; response?: unknown }
  | { type: 'attempt_finish'; attemptId: string; unit: string; mode: string; title: string; score: number; total: number }
  | { type: 'focus'; sessionId: string; unit: string | null; label: string | null; startedAt: string; plannedSeconds: number; focusedSeconds: number; completed: boolean }
  | { type: 'review'; key: string; unit: string | null; rating: Rating; day: string; before: number | null; s: { state: CardSchedule['state']; due: string; interval: number; ease: number; reps: number; lapses: number; step: number } }
  | { type: 'deck'; key: string; name?: string; unit?: string | null; deleted?: boolean }
  | { type: 'pcard'; key: string; deck?: string; front?: string; back?: string; deleted?: boolean }
  | ({ type: 'note'; key: string; deleted?: boolean } & Partial<{ unit: string | null; lesson: string | null; title: string; body: string; tags: string[]; pinned: boolean }>)
  | ({ type: 'highlight'; key: string; deleted?: boolean } & Partial<Omit<Highlight, 'createdAt' | 'editedAt'>>)
  | ({ type: 'assessment'; key: string; deleted?: boolean } & Partial<Omit<Assessment, 'editedAt' | 'due'> & { due: string }>)
  | ({ type: 'plan_item'; key: string; deleted?: boolean } & Partial<Omit<PlanItem, 'editedAt'>>)
  | { type: 'goal'; key: string; day: string; kind: GoalKind; target: number }
  | ({ type: 'link'; key: string; deleted?: boolean } & Partial<Omit<SavedLink, 'createdAt' | 'editedAt'>>)
  | ({ type: 'collection'; key: string; deleted?: boolean } & Partial<Omit<Collection, 'createdAt' | 'editedAt'>>)
)

/** Actions saved by apply_flashcard_ops rather than apply_progress_ops. */
export const FLASHCARD_OPS = new Set<ProgressOp['type']>(['review', 'deck', 'pcard'])
/** Actions saved by apply_note_ops. */
export const NOTE_OPS = new Set<ProgressOp['type']>(['note', 'highlight'])
/** Actions saved by apply_planner_ops. */
export const PLANNER_OPS = new Set<ProgressOp['type']>(['assessment', 'plan_item'])
/** Actions saved by apply_goal_ops. */
export const GOAL_OPS = new Set<ProgressOp['type']>(['goal'])
/** Actions saved by apply_library_ops. */
export const LIBRARY_OPS = new Set<ProgressOp['type']>(['link', 'collection'])

type NewOp = ProgressOp extends infer T ? (T extends ProgressOp ? Omit<T, 'id' | 'at'> : never) : never

const KEY = 'ulh-progress-v1'
const OUTBOX = 'ulh-outbox-v1'
export const emptyProgress = (): ProgressState => ({ v: 1, answers: {}, mistakes: {}, lessons: {}, bookmarks: {}, cards: {}, attempts: [], focus: [], schedules: {}, reviews: [], decks: {}, pcards: {}, notes: {}, highlights: {}, assessments: {}, plan: {}, goals: [], links: {}, collections: {} })

function read<T>(key: string, fallback: T, ok: (x: unknown) => boolean): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const x = JSON.parse(raw)
      if (ok(x)) return x
    }
  } catch {
    /* private mode or corrupted data: start fresh */
  }
  return fallback
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

let state: ProgressState = { ...emptyProgress(), ...read(KEY, emptyProgress(), (s) => (s as ProgressState)?.v === 1) }
let outbox: ProgressOp[] = read(OUTBOX, [], Array.isArray)
const listeners = new Set<() => void>()
const outboxListeners = new Set<() => void>()

const uuid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => ((Math.random() * 16) | 0).toString(16))
const unitOf = (key: string) => key.split('.')[0]
/** The unit of a card: from its key for built-in cards, from its deck for the student's own cards. */
export function cardUnit(s: ProgressState, key: string): string | null {
  if (!key.startsWith('p.')) return unitOf(key)
  const c = s.pcards[key.slice(2)]
  return (c && s.decks[c.deck]?.unit) || null
}

function set(update: (s: ProgressState) => ProgressState) {
  state = update(state)
  write(KEY, state)
  listeners.forEach((l) => l())
}
/** Later changes to the same lesson, bookmark or card replace earlier unsent ones. */
const REPLACEABLE = new Set(['lesson_open', 'lesson_complete', 'bookmark', 'card', 'deck', 'pcard', 'note', 'highlight', 'assessment', 'plan_item', 'goal', 'link', 'collection'])

function queue(op: NewOp, id = uuid()) {
  const keep = REPLACEABLE.has(op.type) ? outbox.filter((o) => !(o.type === op.type && o.key === op.key)) : outbox
  outbox = [...keep, { ...op, id, at: new Date().toISOString() } as ProgressOp]
  write(OUTBOX, outbox)
  outboxListeners.forEach((l) => l())
}

export const newId = uuid

/** Tags are short, lower-case and unique: at most 10 of up to 30 characters. */
export function cleanTags(tags: string[]): string[] {
  const out: string[] = []
  for (const t of tags) {
    const c = t.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, ' ').slice(0, 30)
    if (c && !out.includes(c)) out.push(c)
  }
  return out.slice(0, 10)
}

export const progress = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  recordAnswer(questionKey: string, correct: boolean, ctx?: { attemptId: string; mode: string; title: string; response?: unknown }) {
    set((s) => {
      const mistakes = { ...s.mistakes }
      if (correct) delete mistakes[questionKey]
      else mistakes[questionKey] = Date.now()
      return { ...s, answers: { ...s.answers, [questionKey]: { correct, at: Date.now() } }, mistakes }
    })
    if (ctx) queue({ type: 'answer', key: questionKey, unit: unitOf(questionKey), correct, ...ctx })
  },
  recordAttempt(a: Omit<Attempt, 'finishedAt'>) {
    set((s) => ({ ...s, attempts: [{ ...a, finishedAt: Date.now() }, ...s.attempts.filter((x) => x.id !== a.id)].slice(0, 100) }))
    queue({ type: 'attempt_finish', attemptId: a.id, unit: a.unitId, mode: a.mode, title: a.title, score: a.score, total: a.total })
  },
  openLesson(key: string) {
    set((s) => ({ ...s, lessons: { ...s.lessons, [key]: { ...s.lessons[key], status: s.lessons[key]?.status ?? 'in_progress', lastOpened: Date.now() } } }))
    queue({ type: 'lesson_open', key })
  },
  setLessonComplete(key: string, done: boolean) {
    set((s) => ({
      ...s,
      lessons: { ...s.lessons, [key]: { ...s.lessons[key], lastOpened: s.lessons[key]?.lastOpened ?? Date.now(), status: done ? 'completed' : 'in_progress', completedAt: done ? Date.now() : undefined } },
    }))
    queue({ type: 'lesson_complete', key, done })
  },
  toggleBookmark(key: string) {
    const on = !state.bookmarks[key]
    set((s) => {
      const bookmarks = { ...s.bookmarks }
      if (on) bookmarks[key] = Date.now()
      else delete bookmarks[key]
      return { ...s, bookmarks }
    })
    queue({ type: 'bookmark', key, on })
  },
  setCard(key: string, status: 'known' | 'learning' | null) {
    set((s) => {
      const cards = { ...s.cards }
      if (status) cards[key] = status
      else delete cards[key]
      return { ...s, cards }
    })
    queue({ type: 'card', key, unit: unitOf(key), status })
  },
  recordFocus(f: FocusRecord) {
    set((s) => ({ ...s, focus: [f, ...s.focus.filter((x) => x.id !== f.id)].slice(0, 200) }))
    queue({
      type: 'focus',
      sessionId: f.id,
      unit: f.unitId,
      label: f.label,
      startedAt: new Date(f.startedAt).toISOString(),
      plannedSeconds: f.plannedSeconds,
      focusedSeconds: f.focusedSeconds,
      completed: f.completed,
    })
  },
  /** Save a flashcard answer and the card's new schedule. Each answer is saved exactly once. */
  recordReview(key: string, rating: Rating, next: CardSchedule, day: string) {
    const id = uuid()
    const prev = state.schedules[key]
    set((s) => ({
      ...s,
      schedules: { ...s.schedules, [key]: next },
      reviews: [{ id, key, rating, at: next.last ?? Date.now(), day }, ...s.reviews].slice(0, 2000),
    }))
    queue(
      {
        type: 'review',
        key,
        unit: cardUnit(state, key),
        rating,
        day,
        before: prev ? prev.interval : null,
        s: { state: next.state, due: new Date(next.due).toISOString(), interval: next.interval, ease: next.ease, reps: next.reps, lapses: next.lapses, step: next.step },
      },
      id,
    )
  },
  saveDeck(id: string, deck: { name: string; unit: string | null }) {
    set((s) => ({ ...s, decks: { ...s.decks, [id]: { createdAt: s.decks[id]?.createdAt ?? Date.now(), ...deck } } }))
    queue({ type: 'deck', key: id, name: deck.name, unit: deck.unit })
  },
  /** Deletes a deck, its cards and their schedules. */
  deleteDeck(id: string) {
    const cardIds = Object.entries(state.pcards).filter(([, c]) => c.deck === id).map(([k]) => k)
    set((s) => {
      const decks = { ...s.decks }
      delete decks[id]
      const pcards = { ...s.pcards }
      const schedules = { ...s.schedules }
      for (const c of cardIds) {
        delete pcards[c]
        delete schedules[`p.${c}`]
      }
      return { ...s, decks, pcards, schedules }
    })
    // Unsent edits to its cards are no longer needed.
    const gone = new Set(cardIds)
    outbox = outbox.filter((o) => !(o.type === 'pcard' && gone.has(o.key)))
    queue({ type: 'deck', key: id, deleted: true })
  },
  saveCard(id: string, card: { deck: string; front: string; back: string }) {
    set((s) => ({ ...s, pcards: { ...s.pcards, [id]: { createdAt: s.pcards[id]?.createdAt ?? Date.now(), ...card } } }))
    queue({ type: 'pcard', key: id, ...card })
  },
  deleteCard(id: string) {
    set((s) => {
      const pcards = { ...s.pcards }
      delete pcards[id]
      const schedules = { ...s.schedules }
      delete schedules[`p.${id}`]
      return { ...s, pcards, schedules }
    })
    queue({ type: 'pcard', key: id, deleted: true })
  },
  saveNote(id: string, note: Omit<Note, 'createdAt' | 'editedAt'>) {
    const clean = { ...note, title: note.title.trim().slice(0, 120), body: note.body.slice(0, 20000), tags: cleanTags(note.tags) }
    set((s) => ({ ...s, notes: { ...s.notes, [id]: { ...clean, createdAt: s.notes[id]?.createdAt ?? Date.now(), editedAt: Date.now() } } }))
    queue({ type: 'note', key: id, ...clean })
  },
  deleteNote(id: string) {
    set((s) => {
      const notes = { ...s.notes }
      delete notes[id]
      return { ...s, notes }
    })
    queue({ type: 'note', key: id, deleted: true })
    this.removeFromCollections(`note:${id}`)
  },
  /** Save a new highlight, or change the colour or note of an existing one (its place never moves). */
  saveHighlight(id: string, h: Omit<Highlight, 'createdAt' | 'editedAt'>) {
    const prev = state.highlights[id]
    const next: Highlight = prev
      ? { ...prev, color: h.color, note: h.note.slice(0, 5000), editedAt: Date.now() }
      : { ...h, quote: h.quote.slice(0, 2000), prefix: h.prefix.slice(-64), suffix: h.suffix.slice(0, 64), note: h.note.slice(0, 5000), createdAt: Date.now(), editedAt: Date.now() }
    set((s) => ({ ...s, highlights: { ...s.highlights, [id]: next } }))
    const { unit, lesson, version, block, pos, quote, prefix, suffix, color, note } = next
    queue({ type: 'highlight', key: id, unit, lesson, version, block, pos, quote, prefix, suffix, color, note })
  },
  deleteHighlight(id: string) {
    set((s) => {
      const highlights = { ...s.highlights }
      delete highlights[id]
      return { ...s, highlights }
    })
    queue({ type: 'highlight', key: id, deleted: true })
  },
  saveAssessment(id: string, a: Omit<Assessment, 'editedAt'>) {
    const clean = { ...a, title: a.title.trim().slice(0, 120), notes: a.notes.slice(0, 2000), weeks: [...new Set(a.weeks)].filter((w) => w >= 1 && w <= 60).sort((x, y) => x - y) }
    set((s) => ({ ...s, assessments: { ...s.assessments, [id]: { ...clean, editedAt: Date.now() } } }))
    queue({ type: 'assessment', key: id, ...clean, due: new Date(clean.due).toISOString() })
  },
  /** Deletes an assessment. Its tasks stay in the plan, no longer linked to it. */
  deleteAssessment(id: string) {
    const linked = Object.entries(state.plan).filter(([, p]) => p.assessment === id)
    set((s) => {
      const assessments = { ...s.assessments }
      delete assessments[id]
      const plan = { ...s.plan }
      for (const [k, p] of linked) plan[k] = { ...p, assessment: null }
      return { ...s, assessments, plan }
    })
    queue({ type: 'assessment', key: id, deleted: true })
  },
  /** Add or change plan tasks, and remove others, in one go. */
  savePlan(changes: { save?: [string, Omit<PlanItem, 'editedAt'>][]; remove?: string[] }) {
    const save = (changes.save ?? []).map(([id, p]) => [id, { ...p, title: p.title.trim().slice(0, 160), minutes: Math.min(480, Math.max(5, Math.round(p.minutes))) }] as const)
    const remove = changes.remove ?? []
    set((s) => {
      const plan = { ...s.plan }
      for (const id of remove) delete plan[id]
      for (const [id, p] of save) plan[id] = { ...p, editedAt: Date.now() }
      return { ...s, plan }
    })
    for (const id of remove) queue({ type: 'plan_item', key: id, deleted: true })
    for (const [id, p] of save) queue({ type: 'plan_item', key: id, ...p })
  },
  saveLink(id: string, link: Omit<SavedLink, 'createdAt' | 'editedAt'>) {
    const clean = { ...link, url: link.url.trim().slice(0, 2000), title: link.title.trim().slice(0, 200), note: link.note.slice(0, 2000), tags: cleanTags(link.tags) }
    set((s) => ({ ...s, links: { ...s.links, [id]: { ...clean, createdAt: s.links[id]?.createdAt ?? Date.now(), editedAt: Date.now() } } }))
    queue({ type: 'link', key: id, ...clean })
  },
  deleteLink(id: string) {
    set((s) => {
      const links = { ...s.links }
      delete links[id]
      return { ...s, links }
    })
    queue({ type: 'link', key: id, deleted: true })
    this.removeFromCollections(`link:${id}`)
  },
  saveCollection(id: string, c: Omit<Collection, 'createdAt' | 'editedAt'>) {
    const clean = { name: c.name.trim().slice(0, 80), description: c.description.slice(0, 500), items: [...new Set(c.items)].slice(0, 500) }
    set((s) => ({ ...s, collections: { ...s.collections, [id]: { ...clean, createdAt: s.collections[id]?.createdAt ?? Date.now(), editedAt: Date.now() } } }))
    queue({ type: 'collection', key: id, ...clean })
  },
  deleteCollection(id: string) {
    set((s) => {
      const collections = { ...s.collections }
      delete collections[id]
      return { ...s, collections }
    })
    queue({ type: 'collection', key: id, deleted: true })
  },
  /** Add or take out one item. */
  toggleInCollection(id: string, ref: LibraryRef) {
    const c = state.collections[id]
    if (!c) return
    this.saveCollection(id, { ...c, items: c.items.includes(ref) ? c.items.filter((x) => x !== ref) : [...c.items, ref] })
  },
  /** When something is deleted, it leaves every collection too. */
  removeFromCollections(ref: LibraryRef) {
    for (const [id, c] of Object.entries(state.collections)) if (c.items.includes(ref)) this.saveCollection(id, { ...c, items: c.items.filter((x) => x !== ref) })
  },
  /** Set the daily goal from `day` (today) on. */
  setGoal(day: string, kind: GoalKind, target: number) {
    const t = Math.min(1000, Math.max(1, Math.round(target)))
    set((s) => ({ ...s, goals: withGoal(s.goals, { day, kind, target: t }) }))
    queue({ type: 'goal', key: day, day, kind, target: t })
  },
  /** Take the account's goals, keeping changes not sent yet. */
  mergeGoals(server: Goal[]) {
    const pending = outbox.filter((o): o is Extract<ProgressOp, { type: 'goal' }> => o.type === 'goal')
    let goals = [...server].sort((a, b) => a.day.localeCompare(b.day))
    for (const o of pending) goals = withGoal(goals, { day: o.day, kind: o.kind, target: o.target })
    if (JSON.stringify(goals) !== JSON.stringify(state.goals)) set((s) => ({ ...s, goals }))
  },
  /**
   * Replace local progress with what the account holds, keeping local changes that have not been
   * saved to the account yet (they are still in the outbox).
   */
  mergeFromServer(server: ServerProgress) {
    set((local) => mergeProgress(local, server, outbox))
  },
  /** Forget everything on this device (used when signing out). Account data is untouched. */
  clearDevice() {
    outbox = []
    write(OUTBOX, outbox)
    outboxListeners.forEach((l) => l())
    set(() => emptyProgress())
  },
  /** For tests. */
  reset() {
    this.clearDevice()
  },
}

export const progressOutbox = {
  get: () => outbox,
  subscribe(l: () => void) {
    outboxListeners.add(l)
    return () => outboxListeners.delete(l)
  },
  /** Remove actions the account has accepted. */
  remove(ids: string[]) {
    if (!ids.length) return
    const gone = new Set(ids)
    outbox = outbox.filter((o) => !gone.has(o.id))
    write(OUTBOX, outbox)
    outboxListeners.forEach((l) => l())
  },
}

/**
 * What the account sends back. The flashcard parts are missing until the database has the
 * spaced-repetition update; local copies are kept as they are until then.
 */
type Optional = 'goals' | 'links' | 'collections' | 'schedules' | 'reviews' | 'decks' | 'pcards' | 'notes' | 'highlights' | 'assessments' | 'plan'
export type ServerProgress = Omit<ProgressState, 'v' | 'mistakes' | Optional> & Partial<Pick<ProgressState, Optional>>

export function mergeProgress(local: ProgressState, server: ServerProgress, pending: ProgressOp[]): ProgressState {
  const keys = new Set(pending.map((o) => o.key).filter(Boolean) as string[])
  const ids = new Set(pending.flatMap((o) => (o.type === 'attempt_finish' ? [o.attemptId] : o.type === 'focus' ? [o.sessionId] : o.type === 'review' ? [o.id] : [])))
  const keepLocal = <T,>(srv: Record<string, T>, loc: Record<string, T>) => {
    const out = { ...srv }
    for (const k of keys) {
      if (k in loc) out[k] = loc[k]
      else delete out[k]
    }
    return out
  }
  const answers = keepLocal(server.answers, local.answers)
  const mistakes: Record<string, number> = {}
  for (const [k, a] of Object.entries(answers)) if (!a.correct) mistakes[k] = a.at
  const lessons = { ...server.lessons }
  for (const [k, l] of Object.entries(lessons)) if (!l.completedAt) lessons[k] = { status: l.status, lastOpened: l.lastOpened }
  return {
    v: 1,
    answers,
    mistakes,
    lessons: keepLocal(lessons, local.lessons),
    bookmarks: keepLocal(server.bookmarks, local.bookmarks),
    cards: keepLocal(server.cards, local.cards),
    attempts: [...local.attempts.filter((a) => ids.has(a.id)), ...server.attempts.filter((a) => !ids.has(a.id))].sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 100),
    focus: [...local.focus.filter((f) => ids.has(f.id)), ...server.focus.filter((f) => !ids.has(f.id))].sort((a, b) => b.startedAt - a.startedAt).slice(0, 200),
    schedules: server.schedules ? keepLocal(server.schedules, local.schedules) : local.schedules,
    reviews: server.reviews
      ? [...local.reviews.filter((r) => ids.has(r.id)), ...server.reviews.filter((r) => !ids.has(r.id))].sort((a, b) => b.at - a.at).slice(0, 2000)
      : local.reviews,
    decks: server.decks ? keepLocal(server.decks, local.decks) : local.decks,
    pcards: server.pcards ? keepLocal(server.pcards, local.pcards) : local.pcards,
    notes: server.notes ? keepLocal(server.notes, local.notes) : local.notes,
    highlights: server.highlights ? keepLocal(server.highlights, local.highlights) : local.highlights,
    assessments: server.assessments ? keepLocal(server.assessments, local.assessments) : local.assessments,
    plan: server.plan ? keepLocal(server.plan, local.plan) : local.plan,
    goals: local.goals,
    links: server.links ? keepLocal(server.links, local.links) : local.links,
    collections: server.collections ? keepLocal(server.collections, local.collections) : local.collections,
  }
}

function withGoal(goals: Goal[], g: Goal): Goal[] {
  return [...goals.filter((x) => x.day !== g.day), g].sort((a, b) => a.day.localeCompare(b.day))
}

export function useProgress(): ProgressState {
  return useSyncExternalStore(progress.subscribe, progress.get, progress.get)
}
export function useOutbox(): ProgressOp[] {
  return useSyncExternalStore(progressOutbox.subscribe, progressOutbox.get, progressOutbox.get)
}
