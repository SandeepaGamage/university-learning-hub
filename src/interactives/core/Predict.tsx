import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { renderInline } from '@/content/inline'
import type { PredictProps } from './Predict.schema'

/**
 * A guess before the explanation: guessing first, even wrongly, makes the answer easier to remember.
 * Not scored and not saved. Options keep their written order.
 */
export default function Predict({ question, options }: PredictProps) {
  const [picked, setPicked] = useState<number | null>(null)
  const done = picked !== null
  return (
    <div>
      <p className="!mt-0 font-medium text-slate-900 dark:text-white">{renderInline(question)}</p>
      <div className="mt-3 grid gap-2">
        {options.map((o, i) => {
          const tone = done && o.correct ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' : picked === i ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40' : 'border-slate-200 dark:border-slate-700'
          return (
            <button
              key={i}
              type="button"
              disabled={done}
              aria-pressed={picked === i}
              onClick={() => setPicked(i)}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-[15px] transition enabled:hover:border-accent-500 ${tone}`}
            >
              <span>{renderInline(o.text)}</span>
              {done && o.correct && <Icon name="check" className="h-4 w-4 shrink-0 text-emerald-600" />}
              {picked === i && !o.correct && <Icon name="x" className="h-4 w-4 shrink-0 text-rose-600" />}
            </button>
          )
        })}
      </div>
      <div aria-live="polite">
        {done && (
          <>
            <p className="animate-fadeUp">
              <strong>{options[picked].correct ? 'Correct.' : 'Not quite.'}</strong> {renderInline(options[picked].feedback)}
            </p>
            <button type="button" className="btn-ghost !px-0" onClick={() => setPicked(null)}>
              <Icon name="redo" className="h-4 w-4" /> Guess again
            </button>
          </>
        )}
      </div>
    </div>
  )
}
