import { useEffect, useMemo, useState } from 'react'
import { newSudoku, sudokuClashes, sudokuPeers, type SudokuLevel } from './logic'
import { clock, ResultBanner, Stat, useFinish, useStopwatch } from './kit'
import { GAME_INFO, useGames } from './games'

/** Fill every row, column and 3×3 box with 1 to 9, each number once. */
export default function SudokuGame() {
  const [level, setLevel] = useState<SudokuLevel>('easy')
  const [round, setRound] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new round makes a new puzzle
  const puzzle = useMemo(() => newSudoku(level), [level, round])
  const [grid, setGrid] = useState(puzzle.puzzle)
  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => (setGrid(puzzle.puzzle), setSel(null)), [puzzle])
  const done = grid.every((v, i) => v === puzzle.solution[i])
  const game = level === 'easy' ? 'sudoku-easy' : 'sudoku-medium'
  const { result, finish, clear } = useFinish(game)
  const watch = useStopwatch(!done, puzzle)
  const best = useGames().bests[game]?.best
  const clashes = sudokuClashes(grid)

  const put = (n: number) => {
    if (sel === null || puzzle.puzzle[sel] || done) return
    const next = [...grid]
    next[sel] = n
    setGrid(next)
    if (next.every((v, i) => v === puzzle.solution[i])) finish(watch.read())
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (sel === null) return
      if (/^[1-9]$/.test(e.key)) put(Number(e.key))
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') put(0)
      else {
        const d = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key]
        if (!d) return
        e.preventDefault()
        setSel((s) => (s === null ? 0 : (s + d + 81) % 81))
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const again = () => (setRound((r) => r + 1), clear())
  const related = sel === null ? new Set<number>() : new Set(sudokuPeers(sel))

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
        <Stat label="Time">{clock(watch.ms)}</Stat>
        <Stat label="Best">{best ? GAME_INFO[game].format(best) : '–'}</Stat>
        <label className="ml-auto text-sm">
          <span className="sr-only">Level</span>
          <select className="input !w-auto !py-1.5" value={level} onChange={(e) => (setLevel(e.target.value as SudokuLevel), clear())}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
          </select>
        </label>
        <button type="button" className="btn-ghost" onClick={again}>
          New puzzle
        </button>
      </div>
      <div className="grid grid-cols-9 overflow-hidden rounded-xl border-2 border-slate-700 dark:border-slate-300" role="grid" aria-label="Sudoku">
        {grid.map((v, i) => {
          const r = Math.floor(i / 9)
          const c = i % 9
          const given = !!puzzle.puzzle[i]
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              aria-label={`Row ${r + 1}, column ${c + 1}: ${v || 'empty'}${given ? ', given' : ''}`}
              aria-selected={sel === i}
              onClick={() => setSel(i)}
              className={`grid aspect-square place-items-center text-lg tabular-nums sm:text-xl ${c % 3 === 2 && c < 8 ? 'border-r-2 border-r-slate-700 dark:border-r-slate-300' : 'border-r border-r-slate-300 dark:border-r-slate-700'} ${r % 3 === 2 && r < 8 ? 'border-b-2 border-b-slate-700 dark:border-b-slate-300' : 'border-b border-b-slate-300 dark:border-b-slate-700'} ${
                sel === i ? 'bg-accent-200 dark:bg-accent-800' : sel !== null && v && grid[sel] === v ? 'bg-accent-100 dark:bg-accent-900/60' : related.has(i) ? 'bg-slate-100 dark:bg-slate-800' : 'bg-white/60 dark:bg-slate-900'
              } ${clashes.has(i) && !given ? 'text-rose-600 dark:text-rose-400' : given ? 'font-extrabold' : 'font-semibold text-accent-700 dark:text-accent-300'}`}
            >
              {v || ''}
            </button>
          )
        })}
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button key={n} type="button" className="btn-soft justify-center !px-0 text-lg" onClick={() => put(n)} disabled={sel === null || done}>
            {n}
          </button>
        ))}
        <button type="button" className="btn-ghost justify-center !px-0" onClick={() => put(0)} disabled={sel === null || done} aria-label="Clear square">
          ✕
        </button>
      </div>
      <p className="mt-2 text-center text-xs text-slate-500">Pick a square, then a number. Numbers that clash turn red.</p>
      <ResultBanner game={game} result={result} onAgain={again}>
        Solved in {clock(result?.score ?? 0)}!
      </ResultBanner>
    </div>
  )
}
