import { useEffect, useState } from 'react'
import { flipMemory, memoryDone, newMemory } from './logic'
import { ResultBanner, Stat, useFinish } from './kit'
import { useGames } from './games'

/** Turn over two cards at a time and find all the matching pairs in as few moves as you can. */
export default function MemoryGame() {
  const [g, setG] = useState(() => newMemory())
  const { result, finish, clear } = useFinish('memory')
  const best = useGames().bests.memory?.best

  // Two cards that do not match turn back after a moment.
  useEffect(() => {
    if (g.up.length < 2) return
    const t = setTimeout(() => setG((x) => (x.up.length === 2 ? { ...x, up: [] } : x)), 900)
    return () => clearTimeout(t)
  }, [g.up])

  const flip = (i: number) => {
    const next = flipMemory(g, i)
    setG(next)
    if (!memoryDone(g) && memoryDone(next)) finish(next.moves)
  }
  const again = () => (setG(newMemory()), clear())
  const pairs = g.cards.filter((c) => c.matched).length / 2

  return (
    <div className="mx-auto max-w-sm">
      <div className="mb-3 flex items-center justify-center gap-2">
        <Stat label="Moves">{g.moves}</Stat>
        <Stat label="Pairs">{pairs} / {g.cards.length / 2}</Stat>
        <Stat label="Best">{best ?? '–'}</Stat>
        <button type="button" className="btn-ghost ml-auto" onClick={again}>
          New game
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2" role="grid" aria-label="Memory cards">
        {g.cards.map((c, i) => {
          const shown = c.matched || g.up.includes(i)
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              aria-label={shown ? `Card ${i + 1}: ${c.face}${c.matched ? ', matched' : ''}` : `Card ${i + 1}: face down`}
              onClick={() => flip(i)}
              disabled={c.matched}
              className={`grid aspect-square place-items-center rounded-xl text-3xl transition ${c.matched ? 'bg-emerald-100 opacity-70 dark:bg-emerald-950/50' : shown ? 'bg-white shadow ring-2 ring-accent-400 dark:bg-slate-700' : 'bg-accent-600 hover:bg-accent-700 dark:bg-accent-700'}`}
            >
              {shown ? c.face : ''}
            </button>
          )
        })}
      </div>
      <ResultBanner game="memory" result={result} onAgain={again}>
        All pairs found in {g.moves} moves!
      </ResultBanner>
    </div>
  )
}
