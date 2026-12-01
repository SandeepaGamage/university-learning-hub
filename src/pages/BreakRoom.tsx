import { lazy, Suspense, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader, Skeleton } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { BreakBar } from '@/features/games/BreakBar'
import { GAME_INFO, useGames, useGameSync, type GameId } from '@/features/games/games'
import { DAILY_INFO, DAILY_KINDS, type DailyKind } from '@/features/games/daily'
import { dailyStreak, useDailyResults, useDailySync } from '@/features/games/dailyResults'
import { useDates } from '@/features/preferences/preferences'
import { NotFound } from './NotFound'

const DailyChallenge = lazy(() => import('@/features/games/DailyChallenge'))
const Breathing = lazy(() => import('@/features/games/Rest').then((m) => ({ default: m.Breathing })))
const BreakTimer = lazy(() => import('@/features/games/Rest').then((m) => ({ default: m.BreakTimer })))
const Stretches = lazy(() => import('@/features/games/Rest').then((m) => ({ default: m.Stretches })))

export const REST = [
  { slug: 'breathe', title: 'Breathing exercise', emoji: '🌬️', blurb: 'A few slow, guided breaths to calm down.', Page: Breathing },
  { slug: 'timer', title: 'Break timer', emoji: '⏱️', blurb: 'Set a 5, 10 or 15 minute break.', Page: BreakTimer },
  { slug: 'stretch', title: 'Desk stretches', emoji: '🙆', blurb: 'A three-minute routine for your neck, back and eyes.', Page: Stretches },
] as const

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

function DailySection() {
  useDailySync()
  const today = useDates().today()
  const { days } = useDailyResults()
  const done = days[today] ?? {}
  const streak = dailyStreak(days, today)
  const solved = DAILY_KINDS.filter((k) => done[k]?.solved).length
  return (
    <section aria-labelledby="daily-h" className="mb-8">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <h2 id="daily-h" className="text-lg font-bold">
          Today's challenges
        </h2>
        <span className="text-sm text-slate-500">
          {solved} of {DAILY_KINDS.length} solved{streak ? ` · ${streak} day streak` : ''} · the same for everyone today
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {DAILY_KINDS.map((k) => {
          const o = done[k]
          return (
            <li key={k}>
              <Link to={`/break/daily/${k}`} className="card flex h-full flex-col p-4 transition hover:shadow-md">
                <span className="flex items-center justify-between text-2xl" aria-hidden>
                  {DAILY_INFO[k].emoji}
                  {o && <span className={`text-sm font-bold ${o.solved ? 'text-emerald-600' : 'text-slate-400'}`}>{o.solved ? '✓' : '✗'}</span>}
                </span>
                <span className="mt-2 font-bold">{DAILY_INFO[k].title}</span>
                <span className="text-sm text-slate-600 dark:text-slate-400">{o ? (o.solved ? 'Solved today' : 'Tried today') : DAILY_INFO[k].blurb}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function RestSection() {
  return (
    <section aria-labelledby="rest-h" className="mt-8">
      <h2 id="rest-h" className="mb-3 text-lg font-bold">
        Rest and recharge
      </h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {REST.map((r) => (
          <li key={r.slug}>
            <Link to={`/break/${r.slug}`} className="card flex h-full items-start gap-3 p-4 transition hover:shadow-md">
              <span className="text-2xl" aria-hidden>
                {r.emoji}
              </span>
              <span>
                <span className="block font-bold">{r.title}</span>
                <span className="text-sm text-slate-600 dark:text-slate-400">{r.blurb}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function BreakRoom() {
  useGameSync()
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Break Room" title="Take a short break">
        A few minutes away from study helps your brain rest and remember. Pick a game, then come back refreshed. Your personal bests are saved to your account.
      </PageHeader>
      <BreakBar />
      <DailySection />
      <Link to="/break/play" className="card mb-8 flex items-center gap-4 p-4 transition hover:shadow-md">
        <span className="text-3xl" aria-hidden>
          🤝
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Play with a friend</span>
          <span className="text-sm text-slate-600 dark:text-slate-400">Tic-Tac-Toe or Connect Four in a private room. Share a code or link to invite someone.</span>
        </span>
        <Icon name="chevron" className="h-5 w-5 shrink-0 text-slate-400" />
      </Link>
      <h2 className="mb-3 text-lg font-bold">Games</h2>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
      <RestSection />
    </div>
  )
}

/** The page frame for one game, challenge or rest tool. */
function Frame({ emoji, title, blurb, children }: { emoji: string; title: string; blurb: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="mb-4 flex items-center gap-2">
        <Link to="/break" className="btn-ghost shrink-0 whitespace-nowrap !px-2.5">
          <Icon name="back" className="h-4 w-4" /> Break Room
        </Link>
        <h1 className="text-xl font-extrabold sm:text-2xl">
          <span aria-hidden>{emoji}</span> {title}
        </h1>
      </div>
      <BreakBar />
      <p className="mb-4 text-center text-sm text-slate-600 dark:text-slate-400">{blurb}</p>
      <Suspense fallback={<Skeleton className="mx-auto h-80 w-full max-w-sm" />}>{children}</Suspense>
    </div>
  )
}

export function BreakDaily() {
  useDailySync()
  const { kind } = useParams()
  if (!DAILY_KINDS.includes(kind as DailyKind)) return <NotFound />
  const k = kind as DailyKind
  return (
    <Frame emoji={DAILY_INFO[k].emoji} title={DAILY_INFO[k].title} blurb={`${DAILY_INFO[k].blurb} Everyone gets the same one today.`}>
      <DailyChallenge kind={k} />
    </Frame>
  )
}

export function BreakGame() {
  useGameSync()
  const { game } = useParams()
  const g = GAME_LIST.find((x) => x.slug === game)
  const Game = useMemo(() => (g ? lazy(g.load) : null), [g])
  const rest = REST.find((r) => r.slug === game)
  if (rest)
    return (
      <Frame emoji={rest.emoji} title={rest.title} blurb={rest.blurb}>
        <rest.Page />
      </Frame>
    )
  if (!g || !Game) return <NotFound />
  return (
    <Frame emoji={g.emoji} title={g.title} blurb={g.blurb}>
      <Game />
    </Frame>
  )
}
