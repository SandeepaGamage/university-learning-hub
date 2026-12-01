import { useEffect } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { preferences, serverBody } from './preferences'

/**
 * Keeps settings the same on every device while signed in: reads the account's copy on sign-in
 * and when the connection comes back, and saves changes made here a moment after they happen.
 * Only the signed-in student's own profile row is read or written (the database's security rules
 * also enforce this).
 */
export function usePreferencesSync(client: SupabaseClient | null, userId: string | null) {
  useEffect(() => {
    if (!client || !userId) return
    let alive = true
    let server: Record<string, unknown> | null = null
    let loaded = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let pushing = false

    const push = async () => {
      const s = preferences.get()
      if (!loaded || !s.dirty || pushing) return
      pushing = true
      const body = serverBody(server, s)
      const { error } = await client.from('profiles').update({ preferences: body }).eq('id', userId)
      pushing = false
      if (!alive || error) return
      server = body
      preferences.markSaved(s.updatedAt)
      // Something changed while saving: save again.
      if (preferences.get().dirty) schedule()
    }
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(push, 800)
    }
    const pull = async () => {
      const { data, error } = await client.from('profiles').select('preferences').eq('id', userId).maybeSingle()
      if (!alive || error) return
      const p = (data as { preferences?: unknown } | null)?.preferences
      server = p && typeof p === 'object' && !Array.isArray(p) ? (p as Record<string, unknown>) : {}
      loaded = true
      if (preferences.applyServer(server) === 'push') push()
    }

    pull()
    const unsub = preferences.subscribe(() => preferences.get().dirty && schedule())
    window.addEventListener('online', pull)
    return () => {
      alive = false
      clearTimeout(timer)
      unsub()
      window.removeEventListener('online', pull)
    }
  }, [client, userId])
}
