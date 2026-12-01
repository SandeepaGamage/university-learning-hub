import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * The browser's Supabase client. It only ever uses the public (publishable) key: what each person
 * can read or change is decided by the database's security rules, not by this code.
 * Returns null when the site is built without Supabase settings (local preview mode).
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
