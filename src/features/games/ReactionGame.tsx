import { useEffect, useRef, useState } from 'react'
import { average, REACTION_ROUNDS, reactionDelay } from './logic'
import { ResultBanner, Stat, useFinish } from './kit'
import { GAME_INFO, useGames } from './games'

type Phase = 'ready' | 'waiting' | 'go' | 'early' | 'shown'

/** Wait for green, then tap as fast as you can. Five rounds; your average counts. */
export default function ReactionGame() {
  const [phase, setPhase] = useState<Phase>('ready')
  const [times, setTimes] = useState<number[]>([])
  const shownAt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const { result, finish, clear } = useFinish('reaction')
  const best = useGames().bests.reaction?.best
  useEffect(() => () => clearTimeout(timer.current), [])

  const start = () => {
    setPhase('waiting')
    timer.current = setTimeout(() => {
      shownAt.current = performance.now()
      setPhase('go')
    }, reactionDelay())
  }
  const tap = () => {
    if (result) return
    if (phase === 'ready' || phase === 'early' || phase === 'shown') return start()
    if (phase === 'waiting') {
      clearTimeout(timer.current)
      return setPhase('early')
    }
    const ms = Math.round(performance.now() - shownAt.current)
    const next = [...times, ms]
    setTimes(next)
    setPhase('shown')
    if (next.length >= REACTION_ROUNDS) finish(Math.min(2000, Math.max(100, average(next))))
  }
  const again = () => (setTimes([]), setPhase('ready'), clear())
  const last = times[times.length - 1]

  const look: Record<Phase, [string, string]> = {
    ready: ['bg-accent-600 text-white', `Tap to start round ${times.length + 1} of ${REACTION_ROUNDS}`],
    waiting: ['bg-rose-600 text-white', 'Wait for green…'],
    go: ['bg-emerald-500 text-white', 'Tap now!'],
    early: ['bg-amber-500 text-white', 'Too soon! Tap to try this round again.'],
    shown: ['bg-accent-600 text-white', `${last} ms. ${times.length < REACTION_ROUNDS ? `Tap for round ${times.length + 1}.` : ''}`],
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-3 flex items-center justify-center gap-2">
        <Stat label="Round">{Math.min(times.length + 1, REACTION_ROUNDS)} / {REACTION_ROUNDS}</Stat>
        <Stat label="Average">{times.length ? `${average(times)} ms` : '–'}</Stat>
        <Stat label="Best">{best ? GAME_INFO.reaction.format(best) : '–'}</Stat>
      </div>
      <button type="button" onPointerDown={tap} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), tap())} className={`grid h-64 w-full select-none place-items-center rounded-2xl p-6 text-center text-xl font-extrabold ${look[phase][0]}`}>
        <span aria-live="assertive">{look[phase][1]}</span>
      </button>
      <p className="mt-2 text-center text-xs text-slate-500">Tap, click, or press Space. Most people score between 200 and 300 ms.</p>
      <ResultBanner game="reaction" result={result} onAgain={again}>
        Your average was {average(times)} ms ({times.join(', ')} ms).
      </ResultBanner>
    </div>
  )
}
