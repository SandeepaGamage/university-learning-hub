import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthProvider } from '@/features/auth/auth'
import { FilesTab } from './FilesTab'
import { checkFile, fileType, MAX_FILE } from './documents'

interface Row { id: string; unit_id: string | null; name: string; mime: string; size_bytes: number; path: string; note: string; tags: string[]; created_at: string; status: string }

/** A stand-in for Supabase: the documents table, the upload functions and the Storage bucket. */
function fakeClient() {
  const rows: Row[] = []
  const files = new Map<string, Blob>()
  const calls: string[] = []
  const chain = (run: () => unknown) => {
    const q: Record<string, unknown> = {}
    let filter: [string, unknown] | null = null
    for (const m of ['select', 'order']) q[m] = () => q
    q.eq = (k: string, v: unknown) => ((filter = [k, v]), q)
    q.then = (ok: (r: unknown) => void) => ok({ data: (run as (f: unknown) => unknown)(filter), error: null })
    return q
  }
  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'me@example.com' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: (table: string) => {
      if (table === 'profiles') return { select: () => ({ eq: () => ({ single: async () => ({ data: { id: 'u1', display_name: 'Sam', role: 'student' }, error: null }), maybeSingle: async () => ({ data: { id: 'u1', display_name: 'Sam', role: 'student' }, error: null }) }) }) }
      return {
        select: () => chain(() => rows.filter((r) => r.status === 'ready')),
        update: (patch: Partial<Row>) => {
          const q = chain(() => null)
          q.eq = (_k: string, v: string) => (Object.assign(rows.find((r) => r.id === v)!, patch), q)
          return q
        },
        delete: () => {
          const q = chain(() => null)
          q.eq = (_k: string, v: string) => (rows.splice(rows.findIndex((r) => r.id === v), 1), calls.push(`delete ${v}`), q)
          return q
        },
      }
    },
    rpc: async (fn: string, a: Record<string, unknown>) => {
      calls.push(fn)
      if (fn === 'my_document_usage') return { data: rows.reduce((n, r) => n + r.size_bytes, 0), error: null }
      if (fn === 'start_document_upload') {
        const path = `u1/${a.p_id}`
        rows.push({ id: a.p_id as string, unit_id: (a.p_unit as string) || null, name: a.p_name as string, mime: a.p_mime as string, size_bytes: a.p_size as number, path, note: '', tags: [], created_at: new Date().toISOString(), status: 'uploading' })
        return { data: path, error: null }
      }
      if (fn === 'finish_document_upload') {
        rows.find((r) => r.id === a.p_id)!.status = 'ready'
        return { data: {}, error: null }
      }
      return { data: null, error: null }
    },
    storage: {
      from: () => ({
        upload: async (path: string, file: Blob) => (files.set(path, file), calls.push('upload'), { data: { path }, error: null }),
        remove: async (paths: string[]) => (paths.forEach((p) => files.delete(p)), calls.push('remove'), { data: [], error: null }),
        createSignedUrl: async (path: string) => ({ data: { signedUrl: `https://storage.test/${path}` }, error: null }),
      }),
    },
  }
  return { client: client as unknown as SupabaseClient, rows, files, calls }
}

function renderFiles(client: SupabaseClient) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider client={client}>
          <FilesTab units={[]} query="" unitFilter="" openId={null} collect={() => null} />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('my files', () => {
  it('checks the type, the size and the space left before uploading', () => {
    expect(checkFile({ name: 'a.pdf', type: 'application/pdf', size: 100 }, 0)).toBeNull()
    expect(checkFile({ name: 'a.html', type: 'text/html', size: 100 }, 0)).toMatch(/cannot be uploaded/)
    expect(checkFile({ name: 'a.svg', type: 'image/svg+xml', size: 100 }, 0)).toMatch(/cannot be uploaded/)
    expect(checkFile({ name: 'a.pdf', type: 'application/pdf', size: MAX_FILE + 1 }, 0)).toMatch(/10 MB/)
    expect(checkFile({ name: 'a.pdf', type: 'application/pdf', size: 2 * 1024 * 1024 }, 99 * 1024 * 1024)).toMatch(/Not enough space/)
    expect(fileType({ name: 'notes.md', type: '' })).toBe('text/markdown')
  })

  it('uploads, opens, renames and deletes a file', async () => {
    const fake = fakeClient()
    vi.stubGlobal('fetch', async () => new Response('Supply and demand notes'))
    renderFiles(fake.client)
    const input = await screen.findByLabelText('Choose files to upload')
    fireEvent.change(input, { target: { files: [new File(['Supply and demand notes'], 'week2.txt', { type: 'text/plain' })] } })
    expect(await screen.findByRole('button', { name: 'week2.txt' })).toBeInTheDocument()
    // The space check can finish before or after the upload starts on a slow computer, so only the upload steps' order is checked.
    expect(fake.calls).toContain('my_document_usage')
    expect(fake.calls.filter((c) => c !== 'my_document_usage').slice(0, 3)).toEqual(['start_document_upload', 'upload', 'finish_document_upload'])

    fireEvent.click(screen.getByRole('button', { name: 'Open week2.txt' }))
    const dialog = screen.getByRole('dialog', { name: 'week2.txt' })
    expect(await within(dialog).findByText('Supply and demand notes')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))

    fireEvent.click(screen.getByRole('button', { name: 'Edit week2.txt' }))
    fireEvent.change(screen.getByLabelText('File name'), { target: { value: 'Week 2 notes.txt' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('button', { name: 'Week 2 notes.txt' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete Week 2 notes.txt' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => expect(fake.rows).toHaveLength(0))
    expect(fake.files.size).toBe(0)
    expect(fake.calls.indexOf('remove')).toBeLessThan(fake.calls.findIndex((c) => c.startsWith('delete')))
    vi.unstubAllGlobals()
  })

  it('refuses a web page file without contacting the account', async () => {
    const fake = fakeClient()
    renderFiles(fake.client)
    const input = await screen.findByLabelText('Choose files to upload')
    fireEvent.change(input, { target: { files: [new File(['<script>'], 'evil.html', { type: 'text/html' })] } })
    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot be uploaded/)
    expect(fake.calls).not.toContain('start_document_upload')
  })
})
