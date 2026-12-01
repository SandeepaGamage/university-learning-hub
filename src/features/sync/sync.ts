import { useEffect, useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { FLASHCARD_OPS, GOAL_OPS, LIBRARY_OPS, NOTE_OPS, PLANNER_OPS, progress, progressOutbox, type ProgressOp, type ServerProgress } from '@/features/progress/store'

/**
 * Sends saved-on-device study actions to the student's account and pulls back what their other
 * devices saved. Runs only while signed in. When offline, actions wait in the outbox.
 */
export type SyncState = 'idle' | 'syncing' | 'offline' | 'error'
export interface SyncStatus {
  state: SyncState
  lastSynced: number | null
  error: string | null
}

let status: SyncStatus = { state: 'idle', lastSynced: null, error: null }
const listeners = new Set<() => void>()
const setStatus = (s: Partial<SyncStatus>) => {
  status = { ...status, ...s }
  listeners.forEach((l) => l())
}
export const syncStatus = {
  get: () => status,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}
export const useSyncStatus = () => useSyncExternalStore(syncStatus.subscribe, syncStatus.get, syncStatus.get)

type Rpc = (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>

const BATCH = 200
const isNetwork = (e: { message: string }) => /fetch|network|Failed to fetch|Load failed|timeout/i.test(e.message)
/** The database does not have this function yet (an update not applied there). Actions wait, nothing is lost. */
const isMissing = (e: { message: string; code?: string }) => e.code === 'PGRST202' || e.code === '42883' || /Could not find the function/i.test(e.message)

/** Which database function saves each kind of action. */
const rpcFor = (o: ProgressOp) => (FLASHCARD_OPS.has(o.type) ? 'apply_flashcard_ops' : NOTE_OPS.has(o.type) ? 'apply_note_ops' : PLANNER_OPS.has(o.type) ? 'apply_planner_ops' : GOAL_OPS.has(o.type) ? 'apply_goal_ops' : LIBRARY_OPS.has(o.type) ? 'apply_library_ops' : 'apply_progress_ops')

/** Send the outbox, then pull the account's progress. Safe to call repeatedly. */
export async function syncOnce(rpc: Rpc, online = typeof navigator === 'undefined' || navigator.onLine): Promise<void> {
  if (!online) return setStatus({ state: 'offline' })
  setStatus({ state: 'syncing', error: null })
  try {
    const sent = new Set<string>()
    const unavailable = new Set<string>()
    for (;;) {
      const next = progressOutbox.get().filter((o) => !sent.has(o.id) && !unavailable.has(rpcFor(o)))
      if (!next.length) break
      // Send actions in order, in runs that go to the same database function.
      const fn = rpcFor(next[0])
      const batch: ProgressOp[] = []
      for (const o of next) {
        if (rpcFor(o) !== fn || batch.length >= BATCH) break
        batch.push(o)
      }
      batch.forEach((o) => sent.add(o.id))
      if ((await sendBatch(rpc, fn, batch)) === 'missing') unavailable.add(fn)
    }
    const { data, error } = await rpc('my_progress')
    if (error) throw error
    const cards = await rpc('my_flashcards')
    if (cards.error && !isMissing(cards.error)) throw cards.error
    const notes = await rpc('my_notes')
    if (notes.error && !isMissing(notes.error)) throw notes.error
    const planner = await rpc('my_planner')
    if (planner.error && !isMissing(planner.error)) throw planner.error
    const library = await rpc('my_library')
    if (library.error && !isMissing(library.error)) throw library.error
    progress.mergeFromServer({
      ...(data as ServerProgress),
      ...((cards.error ? {} : cards.data) as Partial<ServerProgress>),
      ...((notes.error ? {} : notes.data) as Partial<ServerProgress>),
      ...((planner.error ? {} : planner.data) as Partial<ServerProgress>),
      ...((library.error ? {} : library.data) as Partial<ServerProgress>),
    })
    setStatus({ state: 'idle', lastSynced: Date.now() })
  } catch (e) {
    const err = e as { message: string }
    setStatus(isNetwork(err) ? { state: 'offline' } : { state: 'error', error: err.message })
  }
}

async function sendBatch(rpc: Rpc, fn: string, batch: ProgressOp[]): Promise<'ok' | 'missing'> {
  const { data, error } = await rpc(fn, { ops: batch })
  if (!error) {
    progressOutbox.remove((data as { applied: string[] }).applied)
    return 'ok'
  }
  if (isNetwork(error)) throw error
  if (isMissing(error)) return 'missing'
  // One bad action must not block the rest: send them one at a time and drop any the account refuses.
  for (const op of batch) {
    const r = await rpc(fn, { ops: [op] })
    if (!r.error) progressOutbox.remove((r.data as { applied: string[] }).applied)
    else if (isNetwork(r.error)) throw r.error
    else progressOutbox.remove([op.id])
  }
  return 'ok'
}

/** Keeps the account in sync while signed in: on sign-in, on reconnect, after changes and every few minutes. */
export function useSyncEngine(client: SupabaseClient | null, signedIn: boolean) {
  useEffect(() => {
    if (!client || !signedIn) return
    const rpc: Rpc = (fn, args) => client.rpc(fn, args)
    let timer: ReturnType<typeof setTimeout> | undefined
    let running: Promise<void> | null = null
    const run = () => {
      if (running) return
      running = syncOnce(rpc).finally(() => (running = null))
    }
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(run, 2000)
    }
    const onVisible = () => document.visibilityState === 'visible' && run()
    const onOffline = () => setStatus({ state: 'offline' })
    run()
    const unsub = progressOutbox.subscribe(soon)
    window.addEventListener('online', run)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisible)
    const every = setInterval(run, 5 * 60_000)
    return () => {
      unsub()
      clearTimeout(timer)
      clearInterval(every)
      window.removeEventListener('online', run)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [client, signedIn])
}
