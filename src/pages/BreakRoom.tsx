import { lazy, Suspense, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader, Skeleton } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { BreakBar } from '@/features/games/BreakBar'
import { GAME_INFO, useGames, useGameSync, type GameId } from '@/features/games/games'
import { NotFound } from './NotFound'

/** The solo games. Each is loaded only when opened, so the rest of the hub stays quick. */
export const GAME_LIST = [
  { slug: '2048', title: '2048', emoji: '🔢', blurb: 'Slide and join number tiles to reach 2048.', bests: ['2048'], load: () => import('@/features/games/Game2048') },
  { slug: 'snake', title: 'Snake', emoji: '🐍', blurb: 'Steer the snake to the food and grow longer.', bests: ['snake'], load: () => import('@/features/games/SnakeGame') },
  { slug: 'sudoku', title: 'Sudoku', emoji: '🔲', blurb: 'Fill the grid so every row, column and box has 1 to 9.', bests: ['sudoku-easy', 'sudoku-medium'], load: () => import('@/features/games/SudokuGame') },
  { slug: 'minesweeper', title: 'Minesweeper', emoji: '💣', blurb: 'Clear the field without opening a mine.', bests: ['minesweeper'], load: () => import('@/features/games/MinesGame') },
  { slug: 'memory', title: 'Memory Match', emoji: '🃏', blurb: 'Turn over cards to find all the pairs.', bests: ['memory'], load: () => import('@/features/games/MemoryGame') },
  { slug: 'word', title: 'Word Guess', emoji: '🔤', blurb: 'Find the hidden five-letter word in six guesses.', bests: ['word'], load: () => import('@/features/games/WordGame') },
  { slug: 'reaction', title: 'Reaction Time', emoji: '⚡', blurb: 'Tap the moment the screen turns green.', bests: ['reaction'], load: () => import('@/features/games/ReactionGame') },
  { slug: 'tic-tac-toe', title: 'Tic-Tac-Toe', emoji: '⭕', blurb: 'Three in a row against the computer.', bests: ['ttt'], load: () => import('@/features/games/TicTacToeGame') },
] as const satisfies readonly { slug: string; title: string; emoji: string; blurb: string; bests: readonly GameId[]; load: () => Promise<{ default: React.ComponentType }> }[]

function BestLine({ ids }: { ids: readonly GameId[] }) {
  const { bests } = useGames()
  const parts = ids.flatMap((id) => {
    const b = bests[id]
    return b ? [`${GAME_INFO[id].label}: ${GAME_INFO[id].format(GAME_INFO[id].better === 'wins' ? b.total : b.best)}`] : []
  })
  return <div className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-300">{parts.length ? parts.join(' · ') : 'Not played yet'}</div>
}

export function BreakRoom() {
  useGameSync()
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Break Room" title="Take a short break">
        A few minutes away from study helps your brain rest and remember. Pick a game, then come back refreshed. Your personal bests are saved to your account.
      </PageHeader>
      <BreakBar />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {GAME_LIST.map((g) => (
          <li key={g.slug}>
            <Link to={`/break/${g.slug}`} className="card flex h-full flex-col p-4 transition hover:shadow-md">
              <span className="text-3xl" aria-hidden>
                {g.emoji}
              </span>
              <span className="mt-2 font-bold">{g.title}</span>
              <span className="text-sm text-slate-600 dark:text-slate-400">{g.blurb}</span>
              <BestLine ids={g.bests} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function BreakGame() {
  useGameSync()
  const { game } = useParams()
  const g = GAME_LIST.find((x) => x.slug === game)
  const Game = useMemo(() => (g ? lazy(g.load) : null), [g])
  if (!g || !Game) return <NotFound />
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="mb-4 flex items-center gap-2">
        <Link to="/break" className="btn-ghost !px-2.5">
          <Icon name="back" className="h-4 w-4" /> Break Room
        </Link>
        <h1 className="text-xl font-extrabold sm:text-2xl">
          <span aria-hidden>{g.emoji}</span> {g.title}
        </h1>
      </div>
      <BreakBar />
      <p className="mb-4 text-center text-sm text-slate-600 dark:text-slate-400">{g.blurb}</p>
      <Suspense fallback={<Skeleton className="mx-auto h-80 w-full max-w-sm" />}>
        <Game />
      </Suspense>
    </div>
  )
}
