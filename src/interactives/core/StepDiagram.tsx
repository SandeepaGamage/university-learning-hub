import { useEffect, useState } from 'react'
import { renderInline } from '@/content/inline'
import { Icon } from '@/components/Icon'
import { useReducedMotion } from '@/lib/useReducedMotion'
import type { StepDiagramProps } from './StepDiagram.schema'

const STEP_MS = 4000

export default function StepDiagram({ nodes, steps, loop = false }: StepDiagramProps) {
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const reduced = useReducedMotion()
  const last = steps.length - 1

  useEffect(() => {
    if (!playing) return
    const t = window.setTimeout(() => {
      if (i < last) setI(i + 1)
      else if (loop) setI(0)
      else setPlaying(false)
    }, STEP_MS)
    return () => window.clearTimeout(t)
  }, [playing, i, last, loop])

  const step = steps[i]
  const index = (id: string) => nodes.findIndex((n) => n.id === id)
  const revealedUpTo = Math.max(...steps.slice(0, i + 1).flatMap((s) => s.focus.map(index)))
  const focus = new Set(step.focus)

  const fade = reduced ? '' : 'transition-all duration-500'

  return (
    <div>
      <ol className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center" role="img" aria-label={`Diagram, step ${i + 1} of ${steps.length}: ${step.title}`}>
        {nodes.map((n, k) => {
          const shown = k <= revealedUpTo
          const on = focus.has(n.id)
          return (
            <li key={n.id} className={`flex flex-col items-center gap-2 sm:flex-1 sm:flex-row ${fade}`} style={{ opacity: shown ? 1 : 0.2 }}>
              <span
                className={`flex min-h-[3.25rem] w-full items-center justify-center rounded-xl border px-3 py-2 text-center text-sm ${fade} ${
                  on
                    ? 'border-2 border-accent-600 bg-accent-100 font-bold text-slate-900 dark:border-accent-400 dark:bg-accent-900/60 dark:text-white'
                    : 'border-slate-300 bg-white/70 font-medium text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {n.label}
              </span>
              {k < nodes.length - 1 && (
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 rotate-90 text-slate-400 sm:rotate-0" aria-hidden="true">
                  <path d="M4 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: k < revealedUpTo ? 1 : 0.3 }} />
                </svg>
              )}
            </li>
          )
        })}
      </ol>

      <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/60" aria-live="polite">
        <div className="text-xs font-bold uppercase tracking-wide text-accent-600 dark:text-accent-300">
          Step {i + 1} of {steps.length}
        </div>
        <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">{renderInline(step.title)}</div>
        <p className="!my-1 text-[15px] leading-7">{renderInline(step.text)}</p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-ghost" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} aria-label="Previous step">
          <Icon name="back" className="h-4 w-4" /> Back
        </button>
        <button type="button" className="btn-primary" onClick={() => (i === last && !playing ? (setI(0), setPlaying(true)) : setPlaying((p) => !p))} aria-pressed={playing}>
          <Icon name={playing ? 'pause' : 'play'} className="h-4 w-4" /> {playing ? 'Pause' : i === last ? 'Replay' : 'Play'}
        </button>
        <button type="button" className="btn-ghost" onClick={() => setI(Math.min(last, i + 1))} disabled={i === last} aria-label="Next step">
          Next <Icon name="chevron" className="h-4 w-4" />
        </button>
        <div className="ml-auto flex gap-1" aria-hidden="true">
          {steps.map((_, k) => (
            <span key={k} className={`h-1.5 w-5 rounded-full ${k <= i ? 'bg-accent-500' : 'bg-slate-200 dark:bg-slate-700'}`} />
          ))}
        </div>
      </div>
    </div>
  )
}
