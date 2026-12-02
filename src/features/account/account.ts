import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Note } from '@/features/progress/store'
import { useAuth } from '@/features/auth/auth'

/**
 * Account settings that talk to Supabase: the profile picture, a copy of your data, and deleting
 * the account. Everything here acts only on the signed-in student's own things.
 */

export const AVATAR_SIZE = 256
export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp']
/** Before shrinking. The picture that is uploaded is far smaller (a 256 px square). */
export const AVATAR_MAX_INPUT = 15 * 1024 * 1024
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

export function checkAvatar(file: { type: string; size: number }): string | null {
  if (!AVATAR_TYPES.includes(file.type)) return 'Choose a PNG, JPEG or WebP picture.'
  if (file.size > AVATAR_MAX_INPUT) return 'That picture is too big. Choose one under 15 MB.'
  return null
}

/** Crop the middle square and shrink it, so every picture is small and the same shape. */
export async function squareAvatar(file: Blob): Promise<Blob> {
  const img = await createImageBitmap(file)
  const side = Math.min(img.width, img.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = AVATAR_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser cannot resize pictures')
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
  img.close?.()
  const out = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.85))
  if (out && out.type === 'image/webp') return out
  // Older Safari cannot make WebP.
  const jpeg = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85))
  if (!jpeg) throw new Error('The picture could not be prepared')
  return jpeg
}

const must = <T,>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

export function accountApi(db: SupabaseClient, uid: string) {
  const avatars = () => db.storage.from('avatars')
  return {
    /** Upload a new picture, point the profile at it, then delete the old one. */
    async setAvatar(picture: Blob, old: string | null | undefined, now = Date.now()): Promise<string> {
      const type = EXT[picture.type] ? picture.type : 'image/jpeg'
      const path = `${uid}/avatar-${now}.${EXT[type]}`
      must(await avatars().upload(path, picture, { contentType: type, upsert: false }))
      must(await db.from('profiles').update({ avatar_path: path }).eq('id', uid))
      if (old) await avatars().remove([old])
      return path
    },
    async removeAvatar(old: string) {
      must(await db.from('profiles').update({ avatar_path: null }).eq('id', uid))
      must(await avatars().remove([old]))
    },
    async avatarUrl(path: string): Promise<string> {
      const r = must(await avatars().createSignedUrl(path, 3600))
      if (!r) throw new Error('The picture could not be opened')
      return r.signedUrl
    },
    async exportAll(): Promise<unknown> {
      const data = must(await db.rpc('my_data_export')) as Record<string, unknown>
      const games = await db.rpc('my_game_bests')
      const out: Record<string, unknown> = games.error ? data : { ...data, game_bests: (games.data as Record<string, unknown>[]).map(({ user_id: _, ...r }) => r) }
      const email = await db.rpc('my_email_settings')
      if (!email.error) out.email_settings = email.data
      const sent = await db.from('email_log').select('day, kind, status, error, items, created_at').order('created_at', { ascending: false })
      if (!sent.error) out.email_log = sent.data
      return out
    },
    /**
     * Delete every file the student has in Storage, then the account and all its data.
     * The database refuses to delete the account while any file is left.
     */
    async deleteAccount() {
      for (const bucket of ['documents', 'avatars']) {
        const files = must(await db.storage.from(bucket).list(uid, { limit: 1000 })) ?? []
        const paths = files.map((f) => `${uid}/${f.name}`)
        if (paths.length) must(await db.storage.from(bucket).remove(paths))
      }
      must(await db.rpc('delete_my_account'))
    },
  }
}

/** A short-lived private link to the student's picture, or null when they have none. */
export function useAvatarUrl(): string | null {
  const { client, session, profile } = useAuth()
  const path = profile?.avatar_path ?? null
  const q = useQuery({
    queryKey: ['avatar', path],
    enabled: !!client && !!session && !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: () => accountApi(client!, session!.user.id).avatarUrl(path!),
  })
  return path ? (q.data ?? null) : null
}

/** Initials for the picture placeholder: "Sam Perera" -> "SP". */
export function initials(name: string, email = ''): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length) return words.slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
  return (email[0] ?? '?').toUpperCase()
}

/** The student's notes as one Markdown file, grouped by unit, newest first inside each unit. */
export function notesMarkdown(notes: Record<string, Note>, unitName: (id: string | null) => string, now = new Date()): string {
  const groups = new Map<string, Note[]>()
  for (const n of Object.values(notes)) {
    const k = unitName(n.unit)
    groups.set(k, [...(groups.get(k) ?? []), n])
  }
  const lines = [`# My notes`, '', `Downloaded from the University Learning Hub on ${now.toISOString().slice(0, 10)}.`, '']
  if (!groups.size) lines.push('You have no notes yet.', '')
  for (const [unit, list] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`## ${unit}`, '')
    for (const n of list.sort((a, b) => b.editedAt - a.editedAt)) {
      lines.push(`### ${n.title.replace(/\n/g, ' ')}`, '')
      if (n.tags.length) lines.push(`Tags: ${n.tags.join(', ')}`, '')
      lines.push(n.body.trim() || '_(empty)_', '')
    }
  }
  return lines.join('\n')
}

/** Hand the browser a file to save. */
export function saveFile(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
