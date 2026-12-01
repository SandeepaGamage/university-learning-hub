import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthProvider } from '@/features/auth/auth'
import { Account } from './Account'

function fakeClient(session: unknown = null) {
  const calls: unknown[] = []
  const client = {
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword: async (x: unknown) => (calls.push(['signIn', x]), { data: {}, error: { message: 'Invalid login credentials' } }),
      signUp: async (x: unknown) => (calls.push(['signUp', x]), { data: { session: null }, error: null }),
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'u1', display_name: 'Sandeepa', role: 'student' } }) }) }) }),
    rpc: async () => ({ data: null, error: null }),
  }
  return { client: client as unknown as SupabaseClient, calls }
}

const renderWith = (client: SupabaseClient) =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider client={client}>
        <Account />
      </AuthProvider>
    </MemoryRouter>,
  )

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
})
