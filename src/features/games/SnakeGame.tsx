import { useEffect, useRef, useState } from 'react'
import { newSnake, stepSnake, turnSnake, type Dir } from './logic'
import { ArrowPad, ResultBanner, Stat, useDirections, useFinish } from './kit'
import { useGames } from './games'

const SPEEDS = { slow: 220, normal: 150, fast: 100 } as const

/** Steer the snake to the food. It grows each time it eats; don't hit a wall or yourself. */
export default function SnakeGame() {
  const [s, setS] = useState(() => newSnake())
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState<keyof typeof SPEEDS>('normal')
  const board = useRef<HTMLDivElement>(null)
  const { result, finish, clear } = useFinish('snake')
  const best = useGames().bests.snake?.best

  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setS((x) => stepSnake(x)), SPEEDS[speed])
    return () => clearInterval(t)
  }, [running, speed])
  useEffect(() => {
    if (s.over && running) {
      setRunning(false)
      finish(s.score, false)
    }
  }, [s.over, running, s.score, finish])
  // Pause when the student switches tab.
  useEffect(() => {
    const hide = () => document.hidden && setRunning(false)
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])

  const turn = (d: Dir) => {
    if (s.over) return
    setS((x) => turnSnake(x, d))
    setRunning(true)
  }
  useDirections(board, turn, !s.over)
  const again = () => (setS(newSnake()), setRunning(false), clear())
  const body = new Set(s.body)

  return (
    <div className="mx-auto max-w-sm">
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
        <Stat label="Food">{s.score}</Stat>
        <Stat label="Best">{Math.max(best ?? 0, s.score)}</Stat>
        <label className="ml-auto text-sm">
          <span className="sr-only">Speed</span>
          <select className="input !w-auto !py-1.5" value={speed} onChange={(e) => setSpeed(e.target.value as keyof typeof SPEEDS)}>
            <option value="slow">Slow</option>
            <option value="normal">Normal</option>
            <option value="fast">Fast</option>
          </select>
        </label>
        {!s.over && (
          <button type="button" className="btn-soft" onClick={() => setRunning((r) => !r)}>
            {running ? 'Pause' : 'Start'}
          </button>
        )}
      </div>
      <div ref={board} className="grid touch-none gap-px overflow-hidden rounded-2xl bg-slate-200 p-1 dark:bg-slate-900" style={{ gridTemplateColumns: `repeat(${s.size}, minmax(0, 1fr))` }} aria-label={`Snake board. Food eaten: ${s.score}`} role="img">
        {Array.from({ length: s.size * s.size }, (_, i) => (
          <div key={i} className={`aspect-square rounded-[3px] ${i === s.body[0] ? 'bg-emerald-700 dark:bg-emerald-400' : body.has(i) ? 'bg-emerald-500' : i === s.food ? 'bg-rose-500' : 'bg-white/70 dark:bg-slate-800'}`} />
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-slate-500">{running ? 'Arrow keys, swipes or the buttons steer.' : 'Press an arrow key, swipe or tap a button to start.'}</p>
      <ArrowPad onDir={turn} />
      <ResultBanner game="snake" result={result} onAgain={again}>
        Game over. Your snake ate {s.score} food.
      </ResultBanner>
    </div>
  )
}
