import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AuthProvider } from '@/features/auth/auth'
import { PlayLobby, PlayRoom } from './PlayFriend'
import type { Room } from '@/features/games/rooms'

const base: Room = { id: 'r1', code: 'ABC234', game: 'ttt', state: { b: Array(9).fill(0) }, turn: 1, starter: 1, status: 'waiting', winner: null, moves: 0, last_move: null, host_wins: 0, guest_wins: 0, draws: 0, host_name: 'Sam', guest_name: 'Player 2', me: 1, updated_at: '2026-12-01T10:00:00Z' }

function fakeClient(start: Room) {
  let room = { ...start }
  const calls: [string, unknown][] = []
  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'sam@example.com' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'u1', display_name: 'Sam', role: 'student' } }) }) }) }),
    channel: () => {
      const ch = { on: () => ch, subscribe: () => ch }
      return ch
    },
    removeChannel: async () => null,
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push([fn, args])
      if (fn === 'create_game_room') return { data: { ...room, game: args.p_game }, error: null }
      if (fn === 'join_game_room' || fn === 'get_game_room') return { data: room, error: null }
      if (fn === 'my_game_rooms') return { data: [room], error: null }
      if (fn === 'play_room_move') {
        const b = [...room.state.b]
        b[args.p_move as number] = 1
        room = { ...room, state: { b }, moves: room.moves + 1, turn: 2, updated_at: '2026-12-01T10:00:05Z' }
        return { data: room, error: null }
      }
      return { data: null, error: null }
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

const renderAt = (client: SupabaseClient, path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider client={client}>
          <Routes>
            <Route path="/break/play" element={<PlayLobby />} />
            <Route path="/break/play/:code" element={<PlayRoom />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('play with a friend', () => {
  it('makes a room and shows its code to share', async () => {
    const { client, calls } = fakeClient(base)
    renderAt(client, '/break/play')
    fireEvent.click(await screen.findByRole('button', { name: /New Connect Four room/ }))
    expect(await screen.findByLabelText('Room code A B C 2 3 4')).toBeInTheDocument()
    expect(calls).toContainEqual(['create_game_room', { p_game: 'connect4' }])
    expect(screen.getByText(/Waiting for your friend/)).toBeInTheDocument()
  })

  it('checks a typed code before joining', async () => {
    const { client } = fakeClient(base)
    renderAt(client, '/break/play')
    fireEvent.change(await screen.findByLabelText('Room code'), { target: { value: 'ab-c' } })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('6 letters and numbers')
  })

  it('plays a move on your turn, sending how many moves the board had', async () => {
    const { client, calls } = fakeClient({ ...base, status: 'playing', guest_name: 'Alex' })
    renderAt(client, '/break/play/abc234')
    expect(await screen.findByText('Your turn.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('gridcell', { name: 'Square 5: empty' }))
    expect(await screen.findByText('Waiting for Alex…')).toBeInTheDocument()
    expect(calls).toContainEqual(['play_room_move', { p_room: 'r1', p_move: 4, p_moves: 0 }])
    await waitFor(() => expect(screen.getByRole('gridcell', { name: 'Square 5: X' })).toBeDisabled())
  })
})
