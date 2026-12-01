import { useSyncExternalStore } from 'react'

/**
 * Study progress kept on this device. Phase 6 syncs it to the student's account (and queues
 * changes while offline); the shape matches the database tables so nothing is lost in the move.
 */
export interface ProgressState {
  v: 1
  /** Last answer to each question, by question key. */
  answers: Record<string, { correct: boolean; at: number }>
  /** Questions answered wrong and not yet answered right since. */
  mistakes: Record<string, number>
  lessons: Record<string, { status: 'in_progress' | 'completed'; lastOpened: number; completedAt?: number }>
  bookmarks: Record<string, number>
  cards: Record<string, 'known' | 'learning'>
  attempts: { id: string; unitId: string; mode: string; title: string; score: number; total: number; finishedAt: number }[]
}

const KEY = 'ulh-progress-v1'
const empty = (): ProgressState => ({ v: 1, answers: {}, mistakes: {}, lessons: {}, bookmarks: {}, cards: {}, attempts: [] })

function load(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw)
      if (s?.v === 1) return { ...empty(), ...s }
    }
  } catch {
    /* private mode or corrupted data: start fresh */
  }
  return empty()
}

let state: ProgressState = load()
const listeners = new Set<() => void>()

function set(update: (s: ProgressState) => ProgressState) {
  state = update(state)
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* storage full or blocked: keep working in memory */
  }
  listeners.forEach((l) => l())
}

export const progress = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  recordAnswer(questionKey: string, correct: boolean) {
    set((s) => {
      const mistakes = { ...s.mistakes }
      if (correct) delete mistakes[questionKey]
      else mistakes[questionKey] = Date.now()
      return { ...s, answers: { ...s.answers, [questionKey]: { correct, at: Date.now() } }, mistakes }
    })
  },
  recordAttempt(a: Omit<ProgressState['attempts'][number], 'finishedAt'>) {
    set((s) => ({ ...s, attempts: [{ ...a, finishedAt: Date.now() }, ...s.attempts].slice(0, 100) }))
  },
  openLesson(key: string) {
    set((s) => ({ ...s, lessons: { ...s.lessons, [key]: { ...s.lessons[key], status: s.lessons[key]?.status ?? 'in_progress', lastOpened: Date.now() } } }))
  },
  setLessonComplete(key: string, done: boolean) {
    set((s) => ({
      ...s,
      lessons: { ...s.lessons, [key]: { ...s.lessons[key], lastOpened: s.lessons[key]?.lastOpened ?? Date.now(), status: done ? 'completed' : 'in_progress', completedAt: done ? Date.now() : undefined } },
    }))
  },
  toggleBookmark(key: string) {
    set((s) => {
      const bookmarks = { ...s.bookmarks }
      if (bookmarks[key]) delete bookmarks[key]
      else bookmarks[key] = Date.now()
      return { ...s, bookmarks }
    })
  },
  setCard(key: string, status: 'known' | 'learning' | null) {
    set((s) => {
      const cards = { ...s.cards }
      if (status) cards[key] = status
      else delete cards[key]
      return { ...s, cards }
    })
  },
  /** For tests. */
  reset() {
    set(() => empty())
  },
}

export function useProgress(): ProgressState {
  return useSyncExternalStore(progress.subscribe, progress.get, progress.get)
}
