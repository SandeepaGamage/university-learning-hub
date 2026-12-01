import { useEffect, useState } from 'react'
import { computerMove, winner, type Cell, type TttLevel } from './logic'
import { ResultBanner, Stat, useFinish } from './kit'
import { useGames } from './games'

/** You are X and go first against the computer. Get three in a row. */
export default function TicTacToeGame() {
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null))
  const [level, setLevel] = useState<TttLevel>('easy')
  const { result, finish, clear } = useFinish('ttt')
  const wins = useGames().bests.ttt?.total ?? 0
  const w = winner(board)
  const computerTurn = !w && board.filter(Boolean).length % 2 === 1

  useEffect(() => {
    if (!computerTurn) return
    const t = setTimeout(() => {
      const next = [...board]
      next[computerMove(board, 'O', level)] = 'O'
      setBoard(next)
      const end = winner(next)
      if (end) finish(0, false)
    }, 350)
    return () => clearTimeout(t)
  }, [computerTurn, board, level, finish])

  const play = (i: number) => {
    if (board[i] || w || computerTurn) return
    const next = [...board]
    next[i] = 'X'
    setBoard(next)
    const end = winner(next)
    if (end) finish(end !== 'draw' && end.who === 'X' ? 1 : 0, end !== 'draw')
  }
  const again = () => (setBoard(Array(9).fill(null)), clear())
  const line = w && w !== 'draw' ? w.line : []
  const status = w === 'draw' ? "It's a draw." : w ? (w.who === 'X' ? 'You win!' : 'The computer wins.') : computerTurn ? 'Computer is thinking…' : 'Your turn: you are X.'

  return (
    <div className="mx-auto max-w-xs">
      <div className="mb-3 flex items-center justify-center gap-2">
        <Stat label="Your wins">{wins}</Stat>
        <label className="ml-auto text-sm">
          <span className="sr-only">Difficulty</span>
          <select className="input !w-auto !py-1.5" value={level} onChange={(e) => (setLevel(e.target.value as TttLevel), again())}>
            <option value="easy">Easy</option>
            <option value="hard">Hard (never loses)</option>
          </select>
        </label>
      </div>
      <p className="mb-2 text-center font-semibold" aria-live="polite">
        {status}
      </p>
      <div className="grid grid-cols-3 gap-2" role="grid" aria-label="Tic-Tac-Toe board">
        {board.map((v, i) => (
          <button
            key={i}
            type="button"
            role="gridcell"
            aria-label={`Square ${i + 1}: ${v ?? 'empty'}`}
            onClick={() => play(i)}
            className={`grid aspect-square place-items-center rounded-xl text-5xl font-extrabold ${line.includes(i) ? 'bg-emerald-100 dark:bg-emerald-900/50' : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700'} ${v === 'X' ? 'text-accent-600 dark:text-accent-300' : 'text-rose-500'}`}
          >
            {v ?? ''}
          </button>
        ))}
      </div>
      <ResultBanner game="ttt" result={result} onAgain={again}>
        {status}
      </ResultBanner>
    </div>
  )
}
