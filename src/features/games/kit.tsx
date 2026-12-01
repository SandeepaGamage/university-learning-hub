import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Icon } from '@/components/Icon'
import type { Dir } from './logic'
import { GAME_INFO, games, type GameId } from './games'

/** Save a finished game once and remember whether it beat the personal best. */
export function useFinish(game: GameId) {
  const [result, setResult] = useState<{ score: number; isNew: boolean; won: boolean } | null>(null)
  const finish = useCallback(
    (score: number | null, won = true) => {
      const isNew = score !== null && games.record(game, score)
      setResult({ score: score ?? 0, isNew, won })
    },
    [game],
  )
  return { result, finish, clear: () => setResult(null) }
}

/** The end-of-game message, with Play again. */
export function ResultBanner({ game, result, children, onAgain }: { game: GameId; result: { score: number; isNew: boolean; won: boolean } | null; children?: ReactNode; onAgain: () => void }) {
  if (!result) return null
  return (
    <div role="status" className={`mt-4 rounded-2xl p-4 text-center ${result.won ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100' : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'}`}>
      <div className="font-bold">{children}</div>
      {result.isNew && (
        <div className="mt-1 flex items-center justify-center gap-1 text-sm font-semibold text-amber-700 dark:text-amber-300">
          <Icon name="trophy" className="h-4 w-4" /> New personal best: {GAME_INFO[game].format(result.score)}
        </div>
      )}
      <button type="button" className="btn-primary mt-3" onClick={onAgain} autoFocus>
        <Icon name="redo" className="h-4 w-4" /> Play again
      </button>
    </div>
  )
}

/** Milliseconds since `running` became true, stopping when it becomes false. */
export function useStopwatch(running: boolean, resetKey: unknown) {
  const [ms, setMs] = useState(0)
  const start = useRef<number | null>(null)
  useEffect(() => {
    start.current = null
    setMs(0)
  }, [resetKey])
  useEffect(() => {
    if (!running) return
    if (start.current === null) start.current = Date.now() - ms
    const t = setInterval(() => setMs(Date.now() - start.current!), 250)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  const read = () => (start.current === null ? ms : Date.now() - start.current)
  return { ms, read }
}

export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' }

/** Arrow keys (and WASD) while the page is open, and swipes on the board. */
export function useDirections(board: RefObject<HTMLElement | null>, onDir: (d: Dir) => void, enabled = true) {
  const cb = useRef(onDir)
  cb.current = onDir
  useEffect(() => {
    if (!enabled) return
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      const d = KEYS[e.key]
      if (!d) return
      e.preventDefault()
      cb.current(d)
    }
    window.addEventListener('keydown', key)
    const el = board.current
    let x0 = 0
    let y0 = 0
    const down = (e: TouchEvent) => {
      x0 = e.touches[0]!.clientX
      y0 = e.touches[0]!.clientY
    }
    const up = (e: TouchEvent) => {
      const dx = e.changedTouches[0]!.clientX - x0
      const dy = e.changedTouches[0]!.clientY - y0
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
      cb.current(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
    }
    const block = (e: TouchEvent) => e.preventDefault()
    el?.addEventListener('touchstart', down, { passive: true })
    el?.addEventListener('touchend', up)
    el?.addEventListener('touchmove', block, { passive: false })
    return () => {
      window.removeEventListener('keydown', key)
      el?.removeEventListener('touchstart', down)
      el?.removeEventListener('touchend', up)
      el?.removeEventListener('touchmove', block)
    }
  }, [board, enabled])
}

/** On-screen arrow buttons, for anyone not using a keyboard or swipes. */
export function ArrowPad({ onDir }: { onDir: (d: Dir) => void }) {
  const b = (d: Dir, rot: string, area: string) => (
    <button type="button" className={`btn-soft !p-3 ${area}`} aria-label={`Move ${d}`} onClick={() => onDir(d)}>
      <Icon name="chevron" className={`h-5 w-5 ${rot}`} />
    </button>
  )
  return (
    <div className="mx-auto mt-4 grid w-40 grid-cols-3 gap-2">
      {b('up', '-rotate-90', 'col-start-2')}
      {b('left', 'rotate-180', 'col-start-1 row-start-2')}
      {b('down', 'rotate-90', 'col-start-2 row-start-2')}
      {b('right', '', 'col-start-3 row-start-2')}
    </div>
  )
}

export function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-100 px-3 py-1.5 text-center dark:bg-slate-800">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="font-extrabold tabular-nums">{children}</div>
    </div>
  )
}
