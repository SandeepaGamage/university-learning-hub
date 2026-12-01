import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { supabase as defaultClient } from '@/lib/supabase'

export interface Profile {
  id: string
  display_name: string
  role: 'student' | 'admin'
  /** The profile picture in the private avatars bucket, if any. */
  avatar_path?: string | null
}

export interface AuthState {
  /** False when this copy of the site was built without Supabase settings (local preview). */
  configured: boolean
  client: SupabaseClient | null
  loading: boolean
  session: Session | null
  profile: Profile | null
  refreshProfile: () => Promise<void>
}

const Ctx = createContext<AuthState>({ configured: false, client: null, loading: false, session: null, profile: null, refreshProfile: async () => {} })

export function AuthProvider({ children, client = defaultClient }: { children: ReactNode; client?: SupabaseClient | null }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(!!client)

  const loadProfile = async (s: Session | null) => {
    if (!client || !s) return setProfile(null)
    const { data } = await client.from('profiles').select('*').eq('id', s.user.id).maybeSingle()
    setProfile((data as Profile | null) ?? null)
  }

  useEffect(() => {
    if (!client) return
    let alive = true
    client.auth.getSession().then(({ data }) => {
      if (!alive) return
      setSession(data.session)
      setLoading(false)
      loadProfile(data.session)
    })
    const { data } = client.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      loadProfile(s)
    })
    return () => {
      alive = false
      data.subscription.unsubscribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client])

  return (
    <Ctx.Provider value={{ configured: !!client, client, loading, session, profile, refreshProfile: () => loadProfile(session) }}>{children}</Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)
