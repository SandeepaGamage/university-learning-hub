import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthProvider } from './auth'
import { RequireSignIn } from './RequireSignIn'

const fakeClient = (session: unknown) =>
  ({
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'u1', display_name: 'Sam', role: 'student' } }) }) }) }),
    rpc: async () => ({ data: null, error: null }),
  }) as unknown as SupabaseClient

const renderAt = (client: SupabaseClient | null) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/units/eco100']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider client={client}>
          <Routes>
            <Route element={<RequireSignIn />}>
              <Route path="units/:slug" element={<p>Lesson content</p>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('sign-in requirement', () => {
  it('visitors who are not signed in see the sign-in form, not the content', async () => {
    renderAt(fakeClient(null))
    expect(await screen.findByText('Sign in to start learning')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByText('Lesson content')).not.toBeInTheDocument()
  })

  it('signed-in students see the page they asked for', async () => {
    renderAt(fakeClient({ user: { id: 'u1', email: 'sam@example.com' } }))
    expect(await screen.findByText('Lesson content')).toBeInTheDocument()
  })

  it('sites without accounts switched on stay open', () => {
    renderAt(null)
    expect(screen.getByText('Lesson content')).toBeInTheDocument()
  })
})
