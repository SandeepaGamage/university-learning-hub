import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthProvider } from '@/features/auth/auth'
import { AdminGate, AdminHome, AdminRelease } from './Admin'

const RELEASE = {
  id: 'r1', unit_id: 'eco100', title: 'Topic 2 corrections', description: 'Fixes two slides', revision: 1, status: 'in_review', counts: { eco100: { add: 0, update: 1, remove: 0 } },
  created_by: 'claude', created_at: '2026-12-01T05:00:00Z', submitted_at: '2026-12-01T05:00:00Z', reviewed_at: null, published_at: null, failure_reason: null,
}
const CHANGE = {
  item_key: 'eco100.w2.elasticity', kind: 'lesson', unit_id: 'eco100', week_number: 2, action: 'update', change_size: 'minor', new_version: 2, old_version: 1,
  new_body: { title: 'Elasticity', summary: 'New summary', displayOrder: 1, blocks: [{ type: 'paragraph', text: 'Elasticity measures responsiveness.' }] },
  old_body: { title: 'Elasticity', summary: 'Old summary', displayOrder: 1, blocks: [{ type: 'paragraph', text: 'Elasticity measures responsiveness.' }] },
}

/** A stand-in for the Supabase client: table reads resolve to fixed rows, function calls are recorded. */
function fakeClient(role: 'admin' | 'student') {
  const rpcs: [string, unknown][] = []
  const tables: Record<string, unknown> = {
    profiles: { id: 'u1', display_name: 'Sandeepa', role },
    content_releases: [RELEASE],
    review_notes: [],
    audit_log: [{ id: 1, at: '2026-12-01T05:00:00Z', actor_label: 'claude', action: 'submitted_for_review', details: {} }],
  }
  const query = (table: string) => {
    const rows = tables[table]
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'order', 'limit', 'range']) q[m] = () => q
    q.single = async () => ({ data: Array.isArray(rows) ? rows[0] : rows, error: null })
    q.maybeSingle = q.single
    q.then = (ok: (r: unknown) => void) => ok({ data: rows, error: null })
    return q
  }
  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'me@example.com' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: query,
    rpc: async (fn: string, args: unknown) => {
      rpcs.push([fn, args])
      if (fn === 'release_changes') return { data: [CHANGE], error: null }
      if (fn === 'publish_release') return { data: { ok: true, added: 0, updated: 1, removed: 0 }, error: null }
      return { data: null, error: null }
    },
  }
  return { client: client as unknown as SupabaseClient, rpcs }
}

function renderAt(path: string, client: SupabaseClient) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider client={client}>
          <Routes>
            <Route path="admin" element={<AdminGate />}>
              <Route index element={<AdminHome />} />
              <Route path="releases/:id" element={<AdminRelease />} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('admin review screen', () => {
  it('is closed to students', async () => {
    renderAt('/admin', fakeClient('student').client)
    expect(await screen.findByText('This area is only for the site admin.')).toBeInTheDocument()
  })

  it('lists releases waiting for review', async () => {
    renderAt('/admin', fakeClient('admin').client)
    expect(await screen.findByText('Topic 2 corrections')).toBeInTheDocument()
    expect(screen.getByText('1 release waiting for your review')).toBeInTheDocument()
    expect(screen.getByText('1 changed')).toBeInTheDocument()
  })

  it('shows what changed and publishes only after the admin confirms', async () => {
    const { client, rpcs } = fakeClient('admin')
    renderAt('/admin/releases/r1', client)
    fireEvent.click(await screen.findByRole('button', { name: /Elasticity/ }))
    const diff = screen.getByText('summary').closest('div')!
    expect(within(diff).getByText('Old summary')).toBeInTheDocument()
    expect(within(diff).getByText('New summary')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'New version' }))
    expect(screen.getByText('Elasticity measures responsiveness.')).toBeInTheDocument()

    const publish = screen.getByRole('button', { name: 'Publish' })
    expect(publish).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(publish)
    expect(await screen.findByRole('status')).toHaveTextContent('Published: 0 new, 1 changed, 0 removed.')
    expect(rpcs).toContainEqual(['publish_release', { p_release: 'r1' }])
  })

  it('sending a release back needs a note', async () => {
    const { client, rpcs } = fakeClient('admin')
    renderAt('/admin/releases/r1', client)
    const send = await screen.findByRole('button', { name: 'Request changes' })
    expect(send).toBeDisabled()
    fireEvent.change(screen.getByPlaceholderText('What should Claude change?'), { target: { value: 'Use the slide 12 example' } })
    fireEvent.click(send)
    await screen.findByText('Topic 2 corrections')
    expect(rpcs).toContainEqual(['request_release_changes', { p_release: 'r1', p_note: 'Use the slide 12 example' }])
  })
})
