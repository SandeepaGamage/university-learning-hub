import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useDates } from '@/features/preferences/preferences'
import { dailyRiddle, dailyWord, MEMORY_SHOW_MS, memoryDigits, miniSudoku, numberPuzzle, peers4, riddleMatches, type DailyKind } from './daily'
import { dailyResults, useDailyResults, type DailyOutcome } from './dailyResults'
import WordGame from './WordGame'

const MAX_TRIES = 3

function Done({ outcome, children }: { outcome: DailyOutcome; children?: ReactNode }) {
  return (
    <div role="status" className={`mt-4 rounded-2xl p-4 text-center ${outcome.solved ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100' : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'}`}>
      <div className="font-bold">{outcome.solved ? `Solved${outcome.tries > 1 ? ` in ${outcome.tries} tries` : ' first time'}!` : 'Not this time.'}</div>
      {children && <div className="mt-1 text-sm">{children}</div>}
      <div className="mt-1 text-xs opacity-80">A new challenge arrives tomorrow.</div>
    </div>
  )
}

/** An answer box with a limited number of tries. */
function AnswerBox({ label, inputMode, check, onEnd }: { label: string; inputMode?: 'numeric' | 'text'; check: (s: string) => boolean; onEnd: (solved: boolean, tries: number) => void }) {
  const [value, setValue] = useState('')
  const [tries, setTries] = useState(0)
  const [wrong, setWrong] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!value.trim()) return
    const n = tries + 1
    setTries(n)
    if (check(value)) return onEnd(true, n)
    if (n >= MAX_TRIES) return onEnd(false, n)
    setWrong(true)
    setValue('')
  }
  return (
    <form onSubmit={submit} className="mt-4 flex flex-wrap items-end justify-center gap-2">
      <label className="text-sm">
        <span className="mb-1 block font-semibold">{label}</span>
        <input className="input !w-48" inputMode={inputMode} value={value} onChange={(e) => (setValue(e.target.value), setWrong(false))} autoComplete="off" autoFocus />
      </label>
      <button type="submit" className="btn-primary">
        Check
      </button>
      <p role="status" className="w-full text-center text-sm text-slate-500">
        {wrong ? `Not quite. ${MAX_TRIES - tries} ${MAX_TRIES - tries === 1 ? 'try' : 'tries'} left.` : `${MAX_TRIES} tries.`}
      </p>
    </form>
  )
}

function NumberChallenge({ day, outcome, end }: { day: string; outcome?: DailyOutcome; end: (s: boolean, t: number) => void }) {
  const p = numberPuzzle(day)
  return (
    <div className="text-center">
      <div className="flex flex-wrap items-center justify-center gap-2 text-2xl font-extrabold tabular-nums">
        {p.shown.map((n, i) => (
          <span key={i} className="rounded-xl bg-slate-100 px-3 py-2 dark:bg-slate-800">
            {n}
          </span>
        ))}
        <span className="rounded-xl border-2 border-dashed border-accent-400 px-3 py-2 text-accent-600">{outcome ? p.answer : '?'}</span>
      </div>
      {outcome ? (
        <Done outcome={outcome}>
          The answer is {p.answer}. {p.rule}
        </Done>
      ) : (
        <AnswerBox label="Next number" inputMode="numeric" check={(s) => Number(s.trim()) === p.answer} onEnd={end} />
      )}
    </div>
  )
}

function LogicChallenge({ day, outcome, end }: { day: string; outcome?: DailyOutcome; end: (s: boolean, t: number) => void }) {
  const [{ puzzle, solution }] = useState(() => miniSudoku(day))
  const [grid, setGrid] = useState(() => (outcome ? solution : puzzle))
  const [sel, setSel] = useState<number | null>(null)
  const [checks, setChecks] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const full = grid.every(Boolean)
  const put = (v: number) => {
    if (sel === null || puzzle[sel] || outcome) return
    const g = [...grid]
    g[sel] = v
    setGrid(g)
    setNote(null)
  }
  const check = () => {
    const n = checks + 1
    setChecks(n)
    if (grid.every((v, i) => v === solution[i])) return end(true, n)
    const clash = grid.some((v, i) => v && peers4(i).some((p) => grid[p] === v))
    setNote(clash ? 'Some numbers repeat in a row, column or box.' : 'Not quite right yet.')
  }
  return (
    <div className="mx-auto max-w-[16rem]">
      <div className="grid grid-cols-4 overflow-hidden rounded-xl border-2 border-slate-700 dark:border-slate-300" role="grid" aria-label="Mini Sudoku">
        {grid.map((v, i) => {
          const r = Math.floor(i / 4)
          const c = i % 4
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              aria-label={`Row ${r + 1}, column ${c + 1}: ${v || 'empty'}`}
              aria-selected={sel === i}
              onClick={() => setSel(i)}
              className={`grid aspect-square place-items-center text-2xl ${c === 1 ? 'border-r-2 border-r-slate-700 dark:border-r-slate-300' : c < 3 ? 'border-r border-r-slate-300 dark:border-r-slate-700' : ''} ${r === 1 ? 'border-b-2 border-b-slate-700 dark:border-b-slate-300' : r < 3 ? 'border-b border-b-slate-300 dark:border-b-slate-700' : ''} ${sel === i ? 'bg-accent-200 dark:bg-accent-800' : 'bg-white dark:bg-slate-900'} ${puzzle[i] ? 'font-extrabold' : 'font-semibold text-accent-700 dark:text-accent-300'}`}
            >
              {v || ''}
            </button>
          )
        })}
      </div>
      {outcome ? (
        <Done outcome={outcome} />
      ) : (
        <>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {[1, 2, 3, 4].map((n) => (
              <button key={n} type="button" className="btn-soft justify-center !px-0 text-lg" onClick={() => put(n)} disabled={sel === null}>
                {n}
              </button>
            ))}
            <button type="button" className="btn-ghost justify-center !px-0" onClick={() => put(0)} disabled={sel === null} aria-label="Clear square">
              ✕
            </button>
          </div>
          <button type="button" className="btn-primary mt-3 w-full justify-center" onClick={check} disabled={!full}>
            Check
          </button>
          <p role="status" className="mt-2 text-center text-sm text-slate-500">
            {note ?? 'Fill every square, then check.'}
          </p>
        </>
      )}
    </div>
  )
}

function MemoryChallenge({ day, outcome, end }: { day: string; outcome?: DailyOutcome; end: (s: boolean, t: number) => void }) {
  const digits = memoryDigits(day)
  const [phase, setPhase] = useState<'ready' | 'show' | 'answer'>('ready')
  useEffect(() => {
    if (phase !== 'show') return
    const t = setTimeout(() => setPhase('answer'), MEMORY_SHOW_MS)
    return () => clearTimeout(t)
  }, [phase])
  if (outcome)
    return (
      <Done outcome={outcome}>
        The digits were <span className="font-mono font-bold tracking-widest">{digits}</span>.
      </Done>
    )
  return (
    <div className="text-center">
      {phase === 'ready' && (
        <button type="button" className="btn-primary" onClick={() => setPhase('show')}>
          Show the digits ({MEMORY_SHOW_MS / 1000} seconds)
        </button>
      )}
      {phase === 'show' && (
        <div className="font-mono text-4xl font-extrabold tracking-[0.3em]" aria-live="assertive">
          {digits}
        </div>
      )}
      {phase === 'answer' && <AnswerBox label="Type the 8 digits" inputMode="numeric" check={(s) => s.replace(/\D/g, '') === digits} onEnd={end} />}
      <p className="mt-3 text-xs text-slate-500">Tip: say them in groups, like a phone number.</p>
    </div>
  )
}

function RiddleChallenge({ day, outcome, end }: { day: string; outcome?: DailyOutcome; end: (s: boolean, t: number) => void }) {
  const r = dailyRiddle(day)
  return (
    <div className="text-center">
      <p className="mx-auto max-w-md text-lg font-semibold">{r.question}</p>
      {outcome ? (
        <Done outcome={outcome}>
          Answer: <strong>{r.answers[0]}</strong>. {r.why}
        </Done>
      ) : (
        <AnswerBox label="Your answer" check={(s) => riddleMatches(s, r.answers)} onEnd={end} />
      )}
    </div>
  )
}

/** Today's challenge of one kind. The outcome is saved once; coming back shows it. */
export default function DailyChallenge({ kind }: { kind: DailyKind }) {
  const today = useDates().today()
  const outcome = useDailyResults().days[today]?.[kind]
  const [played, setPlayed] = useState(false)
  const end = (solved: boolean, tries: number) => dailyResults.record(today, kind, solved, tries)
  if (kind === 'word')
    return outcome && !played ? (
      <Done outcome={outcome}>
        Today's word was <strong>{dailyWord(today).toUpperCase()}</strong>.
      </Done>
    ) : (
      <WordGame key={today} answer={dailyWord(today)} onDone={(won, tries) => (setPlayed(true), end(won, tries))} />
    )
  if (kind === 'number') return <NumberChallenge day={today} outcome={outcome} end={end} />
  if (kind === 'logic') return <LogicChallenge key={today} day={today} outcome={outcome} end={end} />
  if (kind === 'memory') return <MemoryChallenge day={today} outcome={outcome} end={end} />
  return <RiddleChallenge day={today} outcome={outcome} end={end} />
}
