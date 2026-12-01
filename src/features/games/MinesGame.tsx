import { useState } from 'react'
import { minesAround, newMines, revealMine, toggleFlag } from './logic'
import { clock, ResultBanner, Stat, useFinish, useStopwatch } from './kit'
import { GAME_INFO, useGames } from './games'

const NUM = ['', 'text-blue-600', 'text-emerald-700', 'text-rose-600', 'text-indigo-800', 'text-amber-800', 'text-cyan-700', 'text-slate-900', 'text-slate-500']

/** Open every square that has no mine. Numbers say how many mines touch that square. */
export default function MinesGame() {
  const [m, setM] = useState(() => newMines())
  const [flagMode, setFlagMode] = useState(false)
  const [round, setRound] = useState(0)
  const { result, finish, clear } = useFinish('minesweeper')
  const watch = useStopwatch(!!m.mine && !m.lost && !m.won, round)
  const best = useGames().bests.minesweeper?.best
  const flags = m.flag.filter(Boolean).length

  const act = (i: number, flag = flagMode) => {
    if (m.lost || m.won) return
    const next = flag ? toggleFlag(m, i) : revealMine(m, i)
    setM(next)
    if (next.won) finish(Math.max(1000, watch.read()))
    else if (next.lost) finish(null, false)
  }
  const again = () => (setM(newMines()), setRound((r) => r + 1), clear())

  return (
    <div className="mx-auto max-w-sm">
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
        <Stat label="Mines">{m.mines - flags}</Stat>
        <Stat label="Time">{clock(watch.ms)}</Stat>
        <Stat label="Best">{best ? GAME_INFO.minesweeper.format(best) : '–'}</Stat>
        <button type="button" className={`ml-auto ${flagMode ? 'btn-primary' : 'btn-soft'}`} aria-pressed={flagMode} onClick={() => setFlagMode((f) => !f)}>
          🚩 Flag mode
        </button>
      </div>
      <div className="grid gap-1 rounded-2xl bg-slate-200 p-1.5 dark:bg-slate-900" style={{ gridTemplateColumns: `repeat(${m.cols}, minmax(0, 1fr))` }} role="grid" aria-label="Minefield">
        {m.open.map((open, i) => {
          const n = minesAround(m, i)
          const boom = open && m.mine?.[i]
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              aria-label={open ? (boom ? 'mine' : n ? `${n} mines near` : 'empty') : m.flag[i] ? 'flagged' : 'hidden'}
              onClick={() => act(i)}
              onContextMenu={(e) => (e.preventDefault(), act(i, true))}
              className={`grid aspect-square place-items-center rounded-md text-base font-extrabold ${open ? (boom ? 'bg-rose-500 text-white' : 'bg-white dark:bg-slate-200') : 'bg-slate-400 hover:bg-slate-500 dark:bg-slate-600 dark:hover:bg-slate-500'} ${open && !boom ? NUM[n] : ''}`}
            >
              {open ? (boom ? '💣' : n || '') : m.flag[i] ? '🚩' : ''}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-center text-xs text-slate-500">Tap to open a square. Right-click, or turn on Flag mode, to mark a mine. Your first tap is always safe.</p>
      <ResultBanner game="minesweeper" result={result} onAgain={again}>
        {result?.won ? `Cleared in ${clock(result.score)}!` : 'Boom! You found a mine. Try again?'}
      </ResultBanner>
    </div>
  )
}
