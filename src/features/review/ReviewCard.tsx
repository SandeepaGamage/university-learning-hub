import { useEffect, useState } from 'react'
import { renderInline } from '@/content/inline'
import { Icon } from '@/components/Icon'
import { RATINGS, preview, type CardSchedule, type Rating } from './scheduler'
import type { StudyCard } from './deck'

const LABEL: Record<Rating, { name: string; hint: string; cls: string }> = {
  again: { name: 'Again', hint: 'I could not remember', cls: 'border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40' },
  hard: { name: 'Hard', hint: 'Remembered, but struggled', cls: 'border-amber-300 text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40' },
  good: { name: 'Good', hint: 'Remembered correctly', cls: 'border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/40' },
  easy: { name: 'Easy', hint: 'Knew it straight away', cls: 'border-sky-300 text-sky-700 hover:bg-sky-50 dark:border-sky-800 dark:text-sky-300 dark:hover:bg-sky-950/40' },
}

/**
 * One flashcard: read the front, try to recall, show the answer, then say how well you remembered.
 * Keyboard: Space shows the answer, 1–4 answer Again / Hard / Good / Easy.
 */
export function ReviewCard({ card, schedule, label, now, tz, onRate }: { card: StudyCard; schedule: CardSchedule | undefined; label: string; now: number; tz: string; onRate: (r: Rating) => void }) {
  const [shown, setShown] = useState(false)
  const gaps = preview(schedule, now, tz)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (!shown && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        setShown(true)
      } else if (shown && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault()
        onRate(RATINGS[Number(e.key) - 1])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown, onRate])

  return (
    <div>
      <div className="card flex min-h-[260px] flex-col p-6 text-center sm:p-8" aria-live="polite">
        <div className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label} · {card.kind}
          {!schedule && <span className="ml-2 rounded bg-accent-100 px-1.5 py-0.5 text-accent-700 dark:bg-accent-900/60 dark:text-accent-200">New</span>}
        </div>
        <div className="flex flex-1 flex-col justify-center">
          <div className="whitespace-pre-line text-xl font-bold">{card.kind === 'My card' ? card.front : renderInline(card.front)}</div>
          {shown && (
            <div className="mt-5 animate-fadeUp whitespace-pre-line border-t border-slate-200 pt-5 text-[16px] leading-7 dark:border-slate-700">
              {card.kind === 'My card' ? card.back : renderInline(card.back)}
            </div>
          )}
        </div>
      </div>
      {!shown ? (
        <div className="mt-4 flex justify-center">
          <button type="button" className="btn-primary min-w-48 justify-center" onClick={() => setShown(true)}>
            <Icon name="cards" className="h-4 w-4" /> Show answer
          </button>
        </div>
      ) : (
        <div className="mt-4">
          <p className="mb-2 text-center text-sm text-slate-600 dark:text-slate-400">How well did you remember it?</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {RATINGS.map((r, i) => (
              <button key={r} type="button" onClick={() => onRate(r)} className={`rounded-xl border-2 bg-white/60 px-3 py-2.5 text-center transition dark:bg-slate-900 ${LABEL[r].cls}`}>
                <span className="block font-bold">{LABEL[r].name}</span>
                <span className="block text-xs opacity-80">{LABEL[r].hint}</span>
                <span className="mt-1 block text-xs font-semibold">
                  Next: {gaps[r]} <kbd className="ml-1 hidden rounded border border-current px-1 text-[10px] opacity-60 sm:inline">{i + 1}</kbd>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
