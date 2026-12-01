import { useEffect, useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { progress, progressOutbox, type ProgressOp, type ProgressState } from '@/features/progress/store'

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

/** Send the outbox, then pull the account's progress. Safe to call repeatedly. */
export async function syncOnce(rpc: Rpc, online = typeof navigator === 'undefined' || navigator.onLine): Promise<void> {
  if (!online) return setStatus({ state: 'offline' })
  setStatus({ state: 'syncing', error: null })
  try {
    const sent = new Set<string>()
    for (;;) {
      const batch = progressOutbox.get().filter((o) => !sent.has(o.id)).slice(0, BATCH)
      if (!batch.length) break
      batch.forEach((o) => sent.add(o.id))
      await sendBatch(rpc, batch)
    }
    const { data, error } = await rpc('my_progress')
    if (error) throw error
    progress.mergeFromServer(data as Omit<ProgressState, 'v' | 'mistakes'>)
    setStatus({ state: 'idle', lastSynced: Date.now() })
  } catch (e) {
    const err = e as { message: string }
    setStatus(isNetwork(err) ? { state: 'offline' } : { state: 'error', error: err.message })
  }
}

async function sendBatch(rpc: Rpc, batch: ProgressOp[]) {
  const { data, error } = await rpc('apply_progress_ops', { ops: batch })
  if (!error) return progressOutbox.remove((data as { applied: string[] }).applied)
  if (isNetwork(error)) throw error
  // One bad action must not block the rest: send them one at a time and drop any the account refuses.
  for (const op of batch) {
    const r = await rpc('apply_progress_ops', { ops: [op] })
    if (!r.error) progressOutbox.remove((r.data as { applied: string[] }).applied)
    else if (isNetwork(r.error)) throw r.error
    else progressOutbox.remove([op.id])
  }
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
