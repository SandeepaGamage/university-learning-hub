import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '@/features/auth/auth'
import { newId, progress } from '@/features/progress/store'

/**
 * The student's own uploaded files. They live in a private Storage bucket and need an account and
 * a connection (unlike notes, they are not kept on the device).
 */
export interface StudyDocument {
  id: string
  unit: string | null
  name: string
  mime: string
  size: number
  path: string
  note: string
  tags: string[]
  createdAt: number
}

export const MAX_FILE = 10 * 1024 * 1024
export const MAX_TOTAL = 100 * 1024 * 1024
/** The same list as the bucket allows. No web pages, scripts or SVG pictures. */
export const ALLOWED_TYPES: Record<string, string> = {
  'application/pdf': 'PDF',
  'image/png': 'Picture',
  'image/jpeg': 'Picture',
  'image/gif': 'Picture',
  'image/webp': 'Picture',
  'text/plain': 'Text',
  'text/markdown': 'Text',
  'text/csv': 'Spreadsheet',
  'application/msword': 'Word',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
  'application/vnd.ms-powerpoint': 'PowerPoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PowerPoint',
  'application/vnd.ms-excel': 'Excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel',
}
const BY_EXTENSION: Record<string, string> = { md: 'text/markdown', csv: 'text/csv', txt: 'text/plain' }
export const ACCEPT = [...Object.keys(ALLOWED_TYPES), '.md', '.csv', '.txt', '.pdf', '.docx', '.pptx', '.xlsx'].join(',')

/** The file's type, using its extension when the browser does not say (common for .md files). */
export function fileType(file: { name: string; type: string }): string {
  if (file.type && file.type in ALLOWED_TYPES) return file.type
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  return BY_EXTENSION[ext] ?? file.type
}

/** Why a file cannot be uploaded, or null if it can. */
export function checkFile(file: { name: string; type: string; size: number }, used: number): string | null {
  if (!(fileType(file) in ALLOWED_TYPES)) return 'This type of file cannot be uploaded. PDFs, pictures, Word, PowerPoint, Excel and text files are fine.'
  if (file.size > MAX_FILE) return `"${file.name}" is ${formatBytes(file.size)}. Files can be at most 10 MB.`
  if (file.size < 1) return `"${file.name}" is empty.`
  if (used + file.size > MAX_TOTAL) return `Not enough space: you have ${formatBytes(Math.max(0, MAX_TOTAL - used))} left of 100 MB.`
  return null
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`
}

export const canPreview = (mime: string) => mime === 'application/pdf' || mime.startsWith('image/') || mime === 'text/plain' || mime === 'text/markdown' || mime === 'text/csv'

const must = <T,>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

interface Row {
  id: string
  unit_id: string | null
  name: string
  mime: string
  size_bytes: number
  path: string
  note: string
  tags: string[]
  created_at: string
}
const fromRow = (r: Row): StudyDocument => ({ id: r.id, unit: r.unit_id, name: r.name, mime: r.mime, size: Number(r.size_bytes), path: r.path, note: r.note, tags: r.tags, createdAt: Date.parse(r.created_at) })

export function documentsApi(db: SupabaseClient) {
  const bucket = () => db.storage.from('documents')
  return {
    async list(): Promise<{ docs: StudyDocument[]; used: number }> {
      const rows = must(await db.from('documents').select('id, unit_id, name, mime, size_bytes, path, note, tags, created_at').eq('status', 'ready').order('created_at', { ascending: false }))
      const used = Number(must(await db.rpc('my_document_usage')) ?? 0)
      return { docs: (rows as Row[]).map(fromRow), used }
    },
    async upload(file: File, unit: string | null): Promise<string> {
      const id = newId()
      const mime = fileType(file)
      const path = must(await db.rpc('start_document_upload', { p_id: id, p_name: file.name.replace(/[/\\]/g, '-').slice(0, 200), p_mime: mime, p_size: file.size, p_unit: unit ?? '' })) as string
      try {
        must(await bucket().upload(path, file, { contentType: mime, upsert: false }))
      } catch (e) {
        // Give the reservation back so it does not use up space.
        await db.from('documents').delete().eq('id', id)
        throw e
      }
      must(await db.rpc('finish_document_upload', { p_id: id }))
      return id
    },
    async update(id: string, patch: { name?: string; unit?: string | null; note?: string; tags?: string[] }) {
      const row: Record<string, unknown> = { edited_at: new Date().toISOString() }
      if (patch.name !== undefined) row.name = patch.name.replace(/[/\\]/g, '-').trim().slice(0, 200)
      if (patch.unit !== undefined) row.unit_id = patch.unit
      if (patch.note !== undefined) row.note = patch.note.slice(0, 2000)
      if (patch.tags !== undefined) row.tags = patch.tags
      must(await db.from('documents').update(row).eq('id', id))
    },
    async remove(doc: StudyDocument) {
      // The file first: if that fails, the entry stays so the student can try again.
      must(await bucket().remove([doc.path]))
      must(await db.from('documents').delete().eq('id', doc.id))
    },
    /** A short-lived private link, for viewing or (with a name) downloading. */
    async link(doc: StudyDocument, download = false): Promise<string> {
      const r = must(await bucket().createSignedUrl(doc.path, 120, download ? { download: doc.name } : undefined))
      if (!r) throw new Error('The file could not be opened')
      return r.signedUrl
    },
  }
}

export function useDocuments() {
  const { client, session } = useAuth()
  const uid = session?.user.id ?? null
  const api = client && uid ? documentsApi(client) : null
  const qc = useQueryClient()
  const key = ['documents', uid]
  const list = useQuery({ queryKey: key, enabled: !!api, queryFn: () => api!.list() })
  const refresh = () => qc.invalidateQueries({ queryKey: key })
  const upload = useMutation({ mutationFn: ({ file, unit }: { file: File; unit: string | null }) => api!.upload(file, unit), onSettled: refresh })
  const update = useMutation({ mutationFn: ({ id, patch }: { id: string; patch: Parameters<ReturnType<typeof documentsApi>['update']>[1] }) => api!.update(id, patch), onSettled: refresh })
  const remove = useMutation({
    mutationFn: (doc: StudyDocument) => api!.remove(doc),
    onSuccess: (_, doc) => progress.removeFromCollections(`doc:${doc.id}`),
    onSettled: refresh,
  })
  return { available: !!api, list, upload, update, remove, link: (doc: StudyDocument, download?: boolean) => api!.link(doc, download) }
}
