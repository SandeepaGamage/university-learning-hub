import { useEffect, useSyncExternalStore } from 'react'
import type { ContentRepository } from '@/data/repository'

/**
 * Saving content for offline use. The site's code is always stored on the device (PWA precache).
 * Lesson content read from the database is stored by the service worker each time it is fetched
 * (see vite.config.ts), so fetching every unit once stores the whole hub for offline use.
 */
const KEY = 'ulh-offline-saved-v1'
const DAY = 24 * 60 * 60 * 1000

type State = { busy: boolean; done: number; total: number; savedAt: number | null; error: string | null }
const read = (): number | null => {
  try {
    const v = Number(localStorage.getItem(KEY))
    return v > 0 ? v : null
  } catch {
    return null
  }
}
let state: State = { busy: false, done: 0, total: 0, savedAt: read(), error: null }
const listeners = new Set<() => void>()
const set = (s: Partial<State>) => {
  state = { ...state, ...s }
  listeners.forEach((l) => l())
}
export const offlineState = { get: () => state, subscribe: (l: () => void) => (listeners.add(l), () => listeners.delete(l)) }
export const useOfflineState = () => useSyncExternalStore(offlineState.subscribe, offlineState.get)

/** Fetch every unit's weeks, lessons, quizzes and questions once, so all of them work offline. */
export async function saveAllForOffline(repo: ContentRepository): Promise<void> {
  if (state.busy) return
  set({ busy: true, done: 0, total: 0, error: null })
  try {
    const units = await repo.listUnits()
    set({ total: units.length })
    for (const u of units) {
      await Promise.all([repo.listWeeks(u.id), repo.listLessons(u.id), repo.listQuizzes(u.id), repo.listQuestions(u.id), repo.listWeekMaterials(u.id)])
      set({ done: state.done + 1 })
    }
    const now = Date.now()
    try {
      localStorage.setItem(KEY, String(now))
    } catch {
      // Private browsing: the content is still stored, only the date is not remembered.
    }
    set({ busy: false, savedAt: now })
  } catch (e) {
    set({ busy: false, error: e instanceof Error ? e.message : String(e) })
  }
}

/** Keep the offline copy fresh: once a day, when signed in and online, quietly save everything again. */
export function useDailyOfflineSave(repo: ContentRepository, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !navigator.onLine) return
    if (state.savedAt && Date.now() - state.savedAt < DAY) return
    const t = window.setTimeout(() => void saveAllForOffline(repo), 8000)
    return () => window.clearTimeout(t)
  }, [repo, enabled])
}

export function resetOfflineStateForTests() {
  state = { busy: false, done: 0, total: 0, savedAt: null, error: null }
}
