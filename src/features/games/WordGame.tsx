import { useCallback, useEffect, useState } from 'react'
import { letterStates, markGuess, type Mark } from './logic'
import { ResultBanner, useFinish } from './kit'
import { useGames } from './games'
import { WORDS } from './words'

const TRIES = 6
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const TILE: Record<Mark, string> = {
  right: 'bg-emerald-600 text-white border-emerald-600',
  present: 'bg-amber-500 text-white border-amber-500',
  absent: 'bg-slate-500 text-white border-slate-500 dark:bg-slate-600',
}
const SAY: Record<Mark, string> = { right: 'right place', present: 'in the word, wrong place', absent: 'not in the word' }

/** Find the hidden five-letter word in six guesses. Colours show how close each letter is. */
export default function WordGame({ answer: fixed, onDone }: { answer?: string; onDone?: (won: boolean, tries: number) => void }) {
  const [answer, setAnswer] = useState(() => fixed ?? WORDS[Math.floor(Math.random() * WORDS.length)]!)
  const [guesses, setGuesses] = useState<string[]>([])
  const [typing, setTyping] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const { result, finish, clear } = useFinish('word')
  const wins = useGames().bests.word?.plays ?? 0
  const over = guesses.includes(answer) || guesses.length >= TRIES

  const press = useCallback(
    (k: string) => {
      if (over) return
      setNote(null)
      if (k === 'enter') {
        if (typing.length < 5) return setNote('Type five letters first.')
        const next = [...guesses, typing]
        setGuesses(next)
        setTyping('')
        const won = typing === answer
        if (won || next.length >= TRIES) {
          if (onDone) onDone(won, next.length)
          else finish(won ? next.length : null, won)
        }
      } else if (k === 'back') setTyping((t) => t.slice(0, -1))
      else if (/^[a-z]$/.test(k)) setTyping((t) => (t.length < 5 ? t + k : t))
    },
    [over, typing, guesses, answer, finish, onDone],
  )
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if (e.key === 'Enter') press('enter')
      else if (e.key === 'Backspace') press('back')
      else if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toLowerCase())
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [press])
  const again = () => (setAnswer(WORDS[Math.floor(Math.random() * WORDS.length)]!), setGuesses([]), setTyping(''), clear())
  const keys = letterStates(guesses, answer)

  return (
    <div className="mx-auto max-w-sm">
      {!fixed && <p className="mb-3 text-center text-sm text-slate-500">Words found so far: {wins}</p>}
      <div className="grid gap-1.5" aria-label="Guesses">
        {Array.from({ length: TRIES }, (_, r) => {
          const word = guesses[r] ?? (r === guesses.length ? typing : '')
          const marks = guesses[r] ? markGuess(guesses[r]!, answer) : null
          return (
            <div key={r} className="grid grid-cols-5 gap-1.5" aria-label={marks ? `Guess ${r + 1}: ${word.split('').map((ch, i) => `${ch.toUpperCase()} ${SAY[marks[i]!]}`).join(', ')}` : undefined}>
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} aria-hidden className={`grid aspect-square place-items-center rounded-lg border-2 text-2xl font-extrabold uppercase ${marks ? TILE[marks[i]!] : word[i] ? 'border-slate-500 dark:border-slate-400' : 'border-slate-200 dark:border-slate-700'}`}>
                  {word[i] ?? ''}
                </div>
              ))}
            </div>
          )
        })}
      </div>
      <p role="status" className="mt-2 h-5 text-center text-sm text-rose-600 dark:text-rose-400">
        {note}
      </p>
      <div className="mt-1 space-y-1.5" aria-label="Keyboard">
        {ROWS.map((row, r) => (
          <div key={row} className="flex justify-center gap-1">
            {r === 2 && (
              <button type="button" className="btn-soft !px-2 text-xs" onClick={() => press('enter')}>
                Enter
              </button>
            )}
            {row.split('').map((k) => (
              <button key={k} type="button" onClick={() => press(k)} className={`h-11 min-w-0 flex-1 rounded-md text-sm font-bold uppercase ${keys[k] ? TILE[keys[k]!] : 'bg-slate-200 dark:bg-slate-700'}`}>
                {k}
              </button>
            ))}
            {r === 2 && (
              <button type="button" className="btn-soft !px-2" onClick={() => press('back')} aria-label="Delete letter">
                ⌫
              </button>
            )}
          </div>
        ))}
      </div>
      {!fixed && (
        <ResultBanner game="word" result={result} onAgain={again}>
          {result?.won ? `You found it in ${guesses.length} ${guesses.length === 1 ? 'guess' : 'guesses'}!` : `The word was ${answer.toUpperCase()}.`}
        </ResultBanner>
      )}
      {fixed && over && (
        <p role="status" className="mt-3 text-center font-bold">
          {guesses.includes(answer) ? `Solved in ${guesses.length}!` : `The word was ${answer.toUpperCase()}.`}
        </p>
      )}
    </div>
  )
}
