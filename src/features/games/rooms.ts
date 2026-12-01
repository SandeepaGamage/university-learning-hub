import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '@/features/auth/auth'

/** Private two-player rooms. All rules are checked by the database; this file only asks it. */
export type RoomGame = 'ttt' | 'connect4'
export const ROOM_GAMES: Record<RoomGame, { title: string; emoji: string; rows: number; cols: number; line: number; blurb: string }> = {
  ttt: { title: 'Tic-Tac-Toe', emoji: '⭕', rows: 3, cols: 3, line: 3, blurb: 'Take turns. First to get three in a row wins.' },
  connect4: { title: 'Connect Four', emoji: '🔴', rows: 6, cols: 7, line: 4, blurb: 'Drop counters into the columns. First to get four in a row wins.' },
}

export interface Room {
  id: string
  code: string
  game: RoomGame
  state: { b: number[] }
  turn: 1 | 2
  starter: 1 | 2
  status: 'waiting' | 'playing' | 'finished' | 'left'
  winner: 0 | 1 | 2 | null
  moves: number
  last_move: number | null
  host_wins: number
  guest_wins: number
  draws: number
  host_name: string
  guest_name: string
  /** Which player you are: 1 = host, 2 = guest. */
  me: 1 | 2
  updated_at: string
}

const must = <T,>(r: { data: unknown; error: { message: string } | null }): T => {
  if (r.error) throw new Error(friendlyRoomError(r.error.message))
  return r.data as T
}
export function friendlyRoomError(msg: string): string {
  if (/failed to fetch|network/i.test(msg)) return 'Could not reach the server. Check your internet connection.'
  if (/Could not find the function|PGRST202/i.test(msg)) return 'Playing with friends is not switched on yet on this site.'
  return msg
}

export function roomsApi(db: SupabaseClient) {
  return {
    create: async (game: RoomGame) => must<Room>(await db.rpc('create_game_room', { p_game: game })),
    join: async (code: string) => must<Room>(await db.rpc('join_game_room', { p_code: code })),
    get: async (code: string) => must<Room | null>(await db.rpc('get_game_room', { p_code: code })),
    move: async (room: Room, move: number) => must<Room>(await db.rpc('play_room_move', { p_room: room.id, p_move: move, p_moves: room.moves })),
    rematch: async (room: Room) => must<Room>(await db.rpc('rematch_game_room', { p_room: room.id })),
    leave: async (room: Room) => void must<null>(await db.rpc('leave_game_room', { p_room: room.id })),
    mine: async () => must<Room[]>(await db.rpc('my_game_rooms')) ?? [],
  }
}

export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)

/**
 * Open a room by code (joining it if there is a free seat), then keep it up to date: live
 * updates when the server sends them, and a check every few seconds in case they do not arrive.
 */
export function useRoom(code: string) {
  const { client } = useAuth()
  const [room, setRoom] = useState<Room | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const api = client ? roomsApi(client) : null

  const refresh = useCallback(async () => {
    if (!client) return
    try {
      const r = await roomsApi(client).get(code)
      if (r) setRoom((old) => (old && old.updated_at > r.updated_at ? old : r))
    } catch {
      /* offline for a moment: the next check will catch up */
    }
  }, [client, code])

  useEffect(() => {
    if (!client) return
    let gone = false
    setLoading(true)
    roomsApi(client)
      .join(code)
      .then((r) => !gone && (setRoom(r), setError(null)))
      .catch((e: Error) => !gone && setError(e.message))
      .finally(() => !gone && setLoading(false))
    return () => {
      gone = true
    }
  }, [client, code])

  const id = room?.id
  useEffect(() => {
    if (!client || !id) return
    const channel = client
      .channel(`room-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_rooms', filter: `id=eq.${id}` }, () => void refresh())
      .subscribe()
    const poll = setInterval(() => document.visibilityState === 'visible' && void refresh(), 3000)
    return () => {
      clearInterval(poll)
      void client.removeChannel(channel)
    }
  }, [client, id, refresh])

  const act = async (fn: () => Promise<Room | void>) => {
    setError(null)
    try {
      const r = await fn()
      if (r) setRoom(r)
    } catch (e) {
      setError((e as Error).message)
      void refresh()
    }
  }
  return {
    room,
    error,
    loading,
    available: !!api,
    move: (m: number) => room && api && act(() => api.move(room, m)),
    rematch: () => room && api && act(() => api.rematch(room)),
    leave: async () => room && api && (await api.leave(room).catch(() => null)),
  }
}
