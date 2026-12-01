import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Callout, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { useAuth } from '@/features/auth/auth'
import { useOnline } from '@/lib/online'
import { BreakBar } from '@/features/games/BreakBar'
import { findLine } from '@/features/games/logic'
import { cleanCode, ROOM_GAMES, roomsApi, useRoom, type Room, type RoomGame } from '@/features/games/rooms'

const roomLink = (code: string) => `${window.location.origin}/break/play/${code}`

/** Play with a friend: make a private room and share its code, or join a friend's room. */
export function PlayLobby() {
  const { client, session } = useAuth()
  const online = useOnline()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mine = useQuery({ queryKey: ['rooms', session?.user.id], enabled: !!client && !!session, queryFn: () => roomsApi(client!).mine() })

  if (!client || !session)
    return (
      <Shell>
        <Callout variant="info" title="Sign in to play with friends">
          <p>
            Rooms are kept in your account so you and your friend see the same board. <Link to="/account" className="underline">Sign in</Link> to make or join a room.
          </p>
        </Callout>
      </Shell>
    )

  const make = async (game: RoomGame) => {
    setBusy(true)
    setError(null)
    try {
      const r = await roomsApi(client).create(game)
      navigate(`/break/play/${r.code}`)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  const join = (e: FormEvent) => {
    e.preventDefault()
    const c = cleanCode(code)
    if (c.length !== 6) return setError('Room codes have 6 letters and numbers.')
    navigate(`/break/play/${c}`)
  }

  return (
    <Shell>
      {!online && (
        <div className="mb-4">
          <Callout variant="warn">
            <p>You are offline. Playing with a friend needs the internet.</p>
          </Callout>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="card p-5" aria-labelledby="new-h">
          <h2 id="new-h" className="mb-1 font-bold">
            Make a room
          </h2>
          <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Pick a game. You'll get a code and a link to send to your friend.</p>
          <div className="grid gap-2">
            {(Object.keys(ROOM_GAMES) as RoomGame[]).map((g) => (
              <button key={g} type="button" className="btn-soft justify-start" onClick={() => void make(g)} disabled={busy || !online}>
                <span aria-hidden>{ROOM_GAMES[g].emoji}</span> New {ROOM_GAMES[g].title} room
              </button>
            ))}
          </div>
        </section>
        <section className="card p-5" aria-labelledby="join-h">
          <h2 id="join-h" className="mb-1 font-bold">
            Join a friend
          </h2>
          <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Type the 6-character code your friend sent you.</p>
          <form onSubmit={join} className="flex gap-2">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Room code</span>
              <input className="input font-mono uppercase tracking-widest" value={code} onChange={(e) => setCode(cleanCode(e.target.value))} placeholder="ABC234" autoComplete="off" />
            </label>
            <button type="submit" className="btn-primary" disabled={!online}>
              Join
            </button>
          </form>
        </section>
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      )}
      {!!mine.data?.length && (
        <section className="mt-6" aria-labelledby="mine-h">
          <h2 id="mine-h" className="mb-2 font-bold">
            Your rooms
          </h2>
          <ul className="space-y-2">
            {mine.data.map((r) => (
              <li key={r.id}>
                <Link to={`/break/play/${r.code}`} className="card flex items-center gap-3 p-3 hover:shadow-md">
                  <span aria-hidden className="text-xl">
                    {ROOM_GAMES[r.game].emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {ROOM_GAMES[r.game].title} · <span className="font-mono">{r.code}</span>
                    </span>
                    <span className="text-xs text-slate-500">{r.status === 'waiting' ? 'Waiting for a friend to join' : `${r.host_name} vs ${r.guest_name}`}</span>
                  </span>
                  <Icon name="chevron" className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-6 text-xs text-slate-500">Rooms are private: only you and the friend who joins can see them. A room nobody uses for a day is removed. There is no chat.</p>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Break Room" title="Play with a friend" actions={<Link to="/break" className="btn-ghost">Back to the Break Room</Link>}>
        Make a private room and send the code to a friend from your course, or join theirs.
      </PageHeader>
      <BreakBar />
      {children}
    </div>
  )
}

/** One room: waiting for a friend, the game, and the result. */
export function PlayRoom() {
  const { code = '' } = useParams()
  const { client, session } = useAuth()
  const navigate = useNavigate()
  const r = useRoom(cleanCode(code))
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])

  if (!client || !session) return <PlayLobby />
  const room = r.room
  const share = async () => {
    const link = roomLink(room!.code)
    try {
      if (navigator.share) await navigator.share({ title: 'Play with me on the Learning Hub', text: `Join my ${ROOM_GAMES[room!.game].title} room. Code: ${room!.code}`, url: link })
      else {
        await navigator.clipboard.writeText(link)
        setCopied(true)
      }
    } catch {
      /* the student closed the share sheet */
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="mb-4 flex items-center gap-2">
        <Link to="/break/play" className="btn-ghost shrink-0 whitespace-nowrap !px-2.5">
          <Icon name="back" className="h-4 w-4" /> Rooms
        </Link>
        <h1 className="text-xl font-extrabold sm:text-2xl">{room ? `${ROOM_GAMES[room.game].emoji} ${ROOM_GAMES[room.game].title}` : 'Room'}</h1>
      </div>
      <BreakBar />
      {r.loading && !room ? (
        <LoadingState label="Opening the room…" />
      ) : !room ? (
        <Callout variant="warn" title="Could not open this room">
          <p>{r.error ?? 'It may have been closed.'}</p>
          <Link to="/break/play" className="btn-soft mt-2">
            Back to rooms
          </Link>
        </Callout>
      ) : (
        <>
          {room.status === 'waiting' ? (
            <div className="card mx-auto max-w-md p-6 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">Send this code to your friend:</p>
              <p className="my-2 font-mono text-4xl font-extrabold tracking-[0.25em]" aria-label={`Room code ${room.code.split('').join(' ')}`}>
                {room.code}
              </p>
              <button type="button" className="btn-primary" onClick={() => void share()}>
                <Icon name="download" className="h-4 w-4 rotate-180" /> {copied ? 'Link copied' : 'Share the link'}
              </button>
              <p className="mt-4 text-sm text-slate-500" aria-live="polite">
                Waiting for your friend to join… This page updates by itself.
              </p>
            </div>
          ) : (
            <Game room={room} onMove={(m) => void r.move(m)} />
          )}
          {r.error && (
            <p role="alert" className="mt-3 text-center text-sm text-rose-700 dark:text-rose-300">
              {r.error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {room.status === 'finished' && (
              <button type="button" className="btn-primary" onClick={() => void r.rematch()}>
                <Icon name="redo" className="h-4 w-4" /> Play again
              </button>
            )}
            <button
              type="button"
              className="btn-ghost"
              onClick={async () => {
                await r.leave()
                navigate('/break/play')
              }}
            >
              {room.status === 'waiting' ? 'Close room' : 'Leave room'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

const MARK: Record<number, string> = { 1: 'X', 2: 'O' }

function Game({ room, onMove }: { room: Room; onMove: (m: number) => void }) {
  const g = ROOM_GAMES[room.game]
  const b = room.state.b
  const myTurn = room.status === 'playing' && room.turn === room.me
  const line = room.winner ? findLine(b, g.rows, g.cols, g.line) : []
  const names = { 1: room.host_name, 2: room.guest_name } as const
  const you = (p: 1 | 2) => (p === room.me ? 'You' : names[p])
  const status =
    room.status === 'left'
      ? 'Your friend left the room.'
      : room.status === 'finished'
        ? room.winner === 0
          ? "It's a draw."
          : room.winner === room.me
            ? 'You win! 🎉'
            : `${names[room.winner as 1 | 2]} wins.`
        : myTurn
          ? 'Your turn.'
          : `Waiting for ${names[room.turn]}…`
  const piece = (p: number) =>
    room.game === 'ttt' ? (
      <span className={p === 1 ? 'text-accent-600 dark:text-accent-300' : 'text-rose-500'}>{MARK[p]}</span>
    ) : (
      <span className={`block h-[80%] w-[80%] rounded-full ${p === 1 ? 'bg-amber-400' : 'bg-rose-500'}`} />
    )
  const label = (p: number) => (p ? (room.game === 'ttt' ? MARK[p] : p === 1 ? 'yellow' : 'red') : 'empty')

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-3 flex items-center justify-between gap-2 text-sm">
        {([1, 2] as const).map((p) => (
          <div key={p} className={`flex min-w-0 items-center gap-2 rounded-xl px-3 py-1.5 ${room.status === 'playing' && room.turn === p ? 'bg-accent-100 font-bold dark:bg-accent-900/50' : 'bg-slate-100 dark:bg-slate-800'}`}>
            <span className="grid h-5 w-5 shrink-0 place-items-center text-base font-extrabold">{piece(p)}</span>
            <span className="truncate">{you(p)}</span>
            <span className="tabular-nums text-slate-500">{p === 1 ? room.host_wins : room.guest_wins}</span>
          </div>
        ))}
      </div>
      <p className="mb-3 text-center font-semibold" aria-live="polite">
        {status}
      </p>
      {room.game === 'ttt' ? (
        <div className="mx-auto grid max-w-xs grid-cols-3 gap-2" role="grid" aria-label="Tic-Tac-Toe board">
          {b.map((v, i) => (
            <button key={i} type="button" role="gridcell" aria-label={`Square ${i + 1}: ${label(v)}`} disabled={!myTurn || !!v} onClick={() => onMove(i)} className={`grid aspect-square place-items-center rounded-xl text-5xl font-extrabold ${line.includes(i) ? 'bg-emerald-100 dark:bg-emerald-900/50' : 'bg-slate-100 dark:bg-slate-800'} ${myTurn && !v ? 'hover:bg-slate-200 dark:hover:bg-slate-700' : ''}`}>
              {v ? piece(v) : ''}
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-blue-700 p-2" role="grid" aria-label="Connect Four board">
          <div className="mb-1 grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, c) => (
              <button key={c} type="button" className="rounded-md py-1 text-xs font-bold text-white hover:bg-blue-600 disabled:opacity-40" disabled={!myTurn || !!b[c]} onClick={() => onMove(c)} aria-label={`Drop in column ${c + 1}`}>
                ▼
              </button>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {b.map((v, i) => (
              <button key={i} type="button" role="gridcell" tabIndex={-1} aria-label={`Row ${Math.floor(i / 7) + 1}, column ${(i % 7) + 1}: ${label(v)}`} disabled={!myTurn || !!b[i % 7]} onClick={() => onMove(i % 7)} className={`grid aspect-square place-items-center rounded-full ${line.includes(i) ? 'bg-emerald-200' : 'bg-white dark:bg-slate-900'} ${room.last_move === i ? 'ring-2 ring-white' : ''}`}>
                {v ? piece(v) : ''}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="mt-3 text-center text-xs text-slate-500">{g.blurb}</p>
    </div>
  )
}
