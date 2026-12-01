import { useRef, useState } from 'react'
import { move2048, new2048, type Dir } from './logic'
import { ArrowPad, ResultBanner, Stat, useDirections, useFinish } from './kit'
import { useGames } from './games'

const COLOURS: Record<number, string> = {
  2: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-100',
  4: 'bg-amber-50 text-slate-700 dark:bg-slate-600 dark:text-white',
  8: 'bg-orange-200 text-orange-950',
  16: 'bg-orange-300 text-orange-950',
  32: 'bg-orange-400 text-white',
  64: 'bg-orange-500 text-white',
  128: 'bg-yellow-300 text-yellow-950',
  256: 'bg-yellow-400 text-yellow-950',
  512: 'bg-yellow-500 text-white',
  1024: 'bg-emerald-500 text-white',
  2048: 'bg-emerald-600 text-white',
}

/** Slide the tiles; equal tiles join and double. Reach 2048, or just score as much as you can. */
export default function Game2048() {
  const [t, setT] = useState(() => new2048())
  const board = useRef<HTMLDivElement>(null)
  const { result, finish, clear } = useFinish('2048')
  const best = useGames().bests['2048']?.best
  const move = (d: Dir) => {
    if (t.over) return
    const next = move2048(t, d)
    setT(next)
    if (next.over) finish(next.score, next.won)
  }
  useDirections(board, move, !t.over)
  const again = () => (setT(new2048()), clear())

  return (
    <div className="mx-auto max-w-sm">
      <div className="mb-3 flex items-center justify-center gap-2">
        <Stat label="Score">{t.score}</Stat>
        <Stat label="Best">{Math.max(best ?? 0, t.score)}</Stat>
        <button type="button" className="btn-ghost ml-auto" onClick={again}>
          New game
        </button>
      </div>
      <div ref={board} className="grid touch-none grid-cols-4 gap-2 rounded-2xl bg-slate-300 p-2 dark:bg-slate-900" role="grid" aria-label={`2048 board, score ${t.score}`}>
        {t.cells.map((v, i) => (
          <div key={i} role="gridcell" aria-label={v ? String(v) : 'empty'} className={`grid aspect-square place-items-center rounded-lg text-xl font-extrabold sm:text-2xl ${v ? (COLOURS[v] ?? 'bg-emerald-800 text-white') : 'bg-slate-200 dark:bg-slate-800'}`}>
            {v || ''}
          </div>
        ))}
      </div>
      {t.won && !t.over && <p className="mt-2 text-center text-sm font-semibold text-emerald-700 dark:text-emerald-400">You made 2048! Keep going for a higher score.</p>}
      <p className="mt-2 text-center text-xs text-slate-500">Use the arrow keys, swipe on the board, or the buttons below.</p>
      <ArrowPad onDir={move} />
      <ResultBanner game="2048" result={result} onAgain={again}>
        No more moves. You scored {t.score}.
      </ResultBanner>
    </div>
  )
}
