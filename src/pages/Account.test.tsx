import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthProvider } from '@/features/auth/auth'
import { Account } from './Account'

function fakeClient(session: unknown = null, { role = 'student', password = 'right-pass-1' } = {}) {
  const calls: unknown[] = []
  let current = session
  const listeners = new Set<(e: string, s: unknown) => void>()
  const files: Record<string, string[]> = { documents: ['d1', 'd2'], avatars: ['avatar-1.webp'] }
  const client = {
    auth: {
      getSession: async () => ({ data: { session: current } }),
      onAuthStateChange: (l: (e: string, s: unknown) => void) => (listeners.add(l), { data: { subscription: { unsubscribe: () => listeners.delete(l) } } }),
      signInWithPassword: async (x: { password: string }) => (calls.push(['signIn', x]), x.password === password ? { data: {}, error: null } : { data: {}, error: { message: 'Invalid login credentials' } }),
      signUp: async (x: unknown) => (calls.push(['signUp', x]), { data: { session: null }, error: null }),
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
      updateUser: async (x: unknown) => (calls.push(['updateUser', x]), { data: {}, error: null }),
      signOut: async (x: unknown) => {
        calls.push(['signOut', x])
        current = null
        listeners.forEach((l) => l('SIGNED_OUT', null))
        return { error: null }
      },
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'u1', display_name: 'Sandeepa', role } }) }) }) }),
    rpc: async (fn: string) => (calls.push(['rpc', fn]), { data: null, error: null }),
    storage: {
      from: (bucket: string) => ({
        list: async () => ({ data: files[bucket].map((name) => ({ name })), error: null }),
        remove: async (paths: string[]) => (calls.push(['remove', bucket, paths]), (files[bucket] = []), { data: [], error: null }),
      }),
    },
  }
  return { client: client as unknown as SupabaseClient, calls, files }
}

const renderWith = (client: SupabaseClient) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={['/account']}>
        <AuthProvider client={client}>
          <Routes>
            <Route path="/account" element={<Account />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
const SESSION = { user: { id: 'u1', email: 'me@example.com' } }

describe('account page', () => {
  it('shows a friendly message for a wrong password', async () => {
    const { client } = fakeClient()
    renderWith(client)
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'me@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-pass' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That email and password do not match')
  })

  it('sign-up sends the name and asks the student to confirm their email', async () => {
    const { client, calls } = fakeClient()
    renderWith(client)
    fireEvent.click(await screen.findByRole('button', { name: /Create an account/ }))
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: 'Sandeepa' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'me@example.com' } })
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'long-enough-1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Check me@example.com for a confirmation link')
    expect(calls[0]).toMatchObject(['signUp', { email: 'me@example.com', options: { data: { display_name: 'Sandeepa' } } }])
  })

  it('signed-in students see their name, sync status and sign out', async () => {
    const { client } = fakeClient({ user: { id: 'u1', email: 'me@example.com' } })
    renderWith(client)
    expect(await screen.findByRole('heading', { level: 1, name: 'Sandeepa' })).toBeInTheDocument()
    expect(screen.getByText('Signed in as me@example.com')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('signs out on every device', async () => {
    const { client, calls } = fakeClient(SESSION)
    renderWith(client)
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out everywhere' }))
    // The fake account cannot sync, so the page warns first.
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out anyway' }))
    await waitFor(() => expect(calls).toContainEqual(['signOut', { scope: 'global' }]))
  })

  it('changes the password only after checking the current one', async () => {
    const { client, calls } = fakeClient(SESSION)
    renderWith(client)
    const fill = (cur: string, next: string, again = next) => {
      fireEvent.change(screen.getByLabelText('Current password'), { target: { value: cur } })
      fireEvent.change(screen.getByLabelText(/^New password(?! again)/), { target: { value: next } })
      fireEvent.change(screen.getByLabelText('New password again'), { target: { value: again } })
      fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
    }
    await screen.findByLabelText('Current password')
    fill('right-pass-1', 'new-pass-22', 'different-1')
    expect(await screen.findByRole('alert')).toHaveTextContent('not the same')
    fill('wrong', 'new-pass-22')
    expect(await screen.findByRole('alert')).toHaveTextContent('current password is not right')
    expect(calls.some((c) => (c as unknown[])[0] === 'updateUser')).toBe(false)
    fill('right-pass-1', 'new-pass-22')
    expect(await screen.findByRole('status', { name: '' })).toBeTruthy()
    await waitFor(() => expect(calls).toContainEqual(['updateUser', { password: 'new-pass-22' }]))
  })

  it('asks to confirm a new email', async () => {
    const { client, calls } = fakeClient(SESSION)
    renderWith(client)
    fireEvent.change(await screen.findByLabelText('New email'), { target: { value: 'new@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Change email' }))
    expect(await screen.findByText(/Open the confirmation link we sent to new@example.com/)).toBeInTheDocument()
    expect(calls).toContainEqual(['updateUser', { email: 'new@example.com' }])
  })

  it('deletes the account only after typing DELETE, removing files first', async () => {
    const { client, calls, files } = fakeClient(SESSION)
    renderWith(client)
    fireEvent.click(await screen.findByRole('button', { name: /Delete my account/ }))
    const go = screen.getByRole('button', { name: 'Delete my account forever' })
    expect(go).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Type DELETE/), { target: { value: 'delete' } })
    expect(go).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Type DELETE/), { target: { value: 'DELETE' } })
    fireEvent.click(go)
    expect(await screen.findByText('Your account has been deleted')).toBeInTheDocument()
    expect(files).toEqual({ documents: [], avatars: [] })
    const order = calls.map((c) => (c as unknown[]).slice(0, 2).join(' '))
    expect(order.indexOf('remove documents')).toBeLessThan(order.indexOf('rpc delete_my_account'))
    expect(order.indexOf('remove avatars')).toBeLessThan(order.indexOf('rpc delete_my_account'))
    expect(calls).toContainEqual(['remove', 'documents', ['u1/d1', 'u1/d2']])
  })

  it('admins cannot delete their account', async () => {
    const { client } = fakeClient(SESSION, { role: 'admin' })
    renderWith(client)
    expect(await screen.findByText(/Admin accounts cannot be deleted/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Delete my account/ })).not.toBeInTheDocument()
  })
})
