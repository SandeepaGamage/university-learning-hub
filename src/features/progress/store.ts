import { useSyncExternalStore } from 'react'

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
)

type NewOp = ProgressOp extends infer T ? (T extends ProgressOp ? Omit<T, 'id' | 'at'> : never) : never

const KEY = 'ulh-progress-v1'
const OUTBOX = 'ulh-outbox-v1'
export const emptyProgress = (): ProgressState => ({ v: 1, answers: {}, mistakes: {}, lessons: {}, bookmarks: {}, cards: {}, attempts: [], focus: [] })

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

function set(update: (s: ProgressState) => ProgressState) {
  state = update(state)
  write(KEY, state)
  listeners.forEach((l) => l())
}
/** Later changes to the same lesson, bookmark or card replace earlier unsent ones. */
const REPLACEABLE = new Set(['lesson_open', 'lesson_complete', 'bookmark', 'card'])

function queue(op: NewOp) {
  const keep = REPLACEABLE.has(op.type) ? outbox.filter((o) => !(o.type === op.type && o.key === op.key)) : outbox
  outbox = [...keep, { ...op, id: uuid(), at: new Date().toISOString() } as ProgressOp]
  write(OUTBOX, outbox)
  outboxListeners.forEach((l) => l())
}

export const newId = uuid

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
  /**
   * Replace local progress with what the account holds, keeping local changes that have not been
   * saved to the account yet (they are still in the outbox).
   */
  mergeFromServer(server: Omit<ProgressState, 'v' | 'mistakes'>) {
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

export function mergeProgress(local: ProgressState, server: Omit<ProgressState, 'v' | 'mistakes'>, pending: ProgressOp[]): ProgressState {
  const keys = new Set(pending.map((o) => o.key).filter(Boolean) as string[])
  const ids = new Set(pending.flatMap((o) => (o.type === 'attempt_finish' ? [o.attemptId] : o.type === 'focus' ? [o.sessionId] : [])))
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
  }
}

export function useProgress(): ProgressState {
  return useSyncExternalStore(progress.subscribe, progress.get, progress.get)
}
export function useOutbox(): ProgressOp[] {
  return useSyncExternalStore(progressOutbox.subscribe, progressOutbox.get, progressOutbox.get)
}
