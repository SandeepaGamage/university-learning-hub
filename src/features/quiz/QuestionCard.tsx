import { useMemo, useState, type FormEvent } from 'react'
import type { Question } from '@/content/schema/questions'
import { SOURCE_LABEL } from '@/content/schema/questions'
import { renderInline } from '@/content/inline'
import { Badge } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { progress, useProgress } from '@/features/progress/store'
import { isCorrect, optionOrder, parseNum, seeded, type Response } from './grading'

const KIND: Record<Question['kind'], string> = { concept: 'Concept', scenario: 'Scenario', application: 'Application', calculation: 'Calculation' }
const TYPE: Record<Question['type'], string> = { mcq: 'Multiple choice', multi: 'Choose all that apply', tf: 'True / false', num: 'Calculation', short: 'Short answer', match: 'Matching' }
const letter = (i: number) => String.fromCharCode(65 + i)
const R = renderInline

function SourceTag({ q }: { q: Question }) {
  const extra = q.source === 'extra'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${extra ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300'}`}
    >
      <Icon name={extra ? 'bulb' : 'book'} className="h-3 w-3" />
      {SOURCE_LABEL[q.source]}
      {q.sourceRef ? ` · ${q.sourceRef}` : ''}
    </span>
  )
}

export interface QuestionCardProps {
  q: Question & { week?: number }
  /** Where the question belongs, e.g. "Topic 3" or "Assessment 2". */
  period?: string
  number?: number
  total?: number
  /** Changes the option order; the same seed always gives the same order. */
  seed?: number
  /** Called once when the answer is marked. */
  onAnswer?: (correct: boolean, response: Response | { type: 'self'; value: boolean }) => void
  footer?: React.ReactNode
}

/** One question with checking, explanations, why-wrong notes and worked steps. */
export function QuestionCard({ q, period, number, total, seed = 1, onAnswer, footer }: QuestionCardProps) {
  const order = useMemo(() => optionOrder(q, seeded(seed * 7919 + q.key.length)), [q, seed])
  const pairOrder = useMemo(() => (q.type === 'match' ? optionOrder({ ...q, type: 'mcq', options: q.pairs.map((p) => p.right), answer: 0 }, seeded(seed + 17)) : []), [q, seed])
  const [choice, setChoice] = useState<number | null>(null)
  const [choices, setChoices] = useState<number[]>([])
  const [text, setText] = useState('')
  const [pairs, setPairs] = useState<Record<number, number>>({})
  const [revealed, setRevealed] = useState(false)
  const [result, setResult] = useState<boolean | null>(null)
  const [showHint, setShowHint] = useState(false)
  const submitted = result !== null
  const id = `q-${q.key}`
  const saved = !!useProgress().bookmarks[q.key]

  const canSubmit =
    q.type === 'num' ? !Number.isNaN(parseNum(text)) : q.type === 'short' ? true : q.type === 'multi' ? choices.length > 0 : q.type === 'match' ? Object.keys(pairs).length === q.pairs.length : choice !== null

  const finish = (ok: boolean, response: Response | { type: 'self'; value: boolean }) => {
    if (submitted) return
    setResult(ok)
    onAnswer?.(ok, response)
  }

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!canSubmit || submitted) return
    if (q.type === 'short') return setRevealed(true)
    const response: Response =
      q.type === 'num'
        ? { type: 'text', value: text }
        : q.type === 'multi'
          ? { type: 'choices', indexes: choices }
          : q.type === 'tf'
            ? { type: 'bool', value: choice === 0 }
            : q.type === 'match'
              ? { type: 'pairs', rights: q.pairs.map((_, i) => pairs[i]) }
              : { type: 'choice', index: choice! }
    finish(isCorrect(q, response) === true, response)
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:px-5 dark:border-slate-800 dark:bg-slate-900/60">
        {number != null && (
          <span className="font-bold text-slate-700 dark:text-slate-200">
            Question {number}
            {total ? ` of ${total}` : ''}
          </span>
        )}
        {q.week != null && (
          <Badge>
            {period ?? `Week ${q.week}`}
          </Badge>
        )}
        <Badge tone="sky">{TYPE[q.type]}</Badge>
        <Badge tone="amber">{KIND[q.kind]}</Badge>
        <span className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => progress.toggleBookmark(q.key)}
            aria-pressed={saved}
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition hover:bg-slate-200 dark:hover:bg-slate-800 ${saved ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}`}
            title={saved ? 'Saved to My Resources' : 'Save this question to My Resources'}
          >
            <Icon name="bookmark" className="h-3.5 w-3.5" /> {saved ? 'Saved' : 'Save'}
          </button>
          <SourceTag q={q} />
        </span>
      </div>

      <form onSubmit={submit} className="p-4 sm:p-5">
        <p id={`${id}-prompt`} className="whitespace-pre-line text-[17px] font-medium leading-7 text-slate-900 dark:text-white">
          {R(q.prompt)}
        </p>

        {(q.type === 'mcq' || q.type === 'tf' || q.type === 'multi') && (
          <div className="mt-4 space-y-2" role={q.type === 'multi' ? 'group' : 'radiogroup'} aria-labelledby={`${id}-prompt`}>
            {(q.type === 'tf' ? [0, 1] : order).map((i, pos) => {
              const label = q.type === 'tf' ? (i === 0 ? 'True' : 'False') : q.options[i]
              const isAns = q.type === 'tf' ? (i === 0) === q.answer : q.type === 'multi' ? q.answers.includes(i) : i === q.answer
              const picked = q.type === 'multi' ? choices.includes(i) : choice === i
              let cls = 'border-slate-200 hover:border-accent-300 hover:bg-accent-50/50 dark:border-slate-700 dark:hover:border-accent-700 dark:hover:bg-accent-950/30'
              if (!submitted && picked) cls = 'border-accent-500 bg-accent-50 ring-2 ring-accent-500/30 dark:bg-accent-950/40'
              if (submitted && isAns) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
              if (submitted && picked && !isAns) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40'
              if (submitted && !picked && !isAns) cls = 'border-slate-200 opacity-80 dark:border-slate-800'
              const why = q.type === 'mcq' ? q.whyWrong?.[i] : null
              const mark = q.type === 'tf' ? label[0] : letter(pos)
              return (
                <div key={i}>
                  <button
                    type="button"
                    role={q.type === 'multi' ? 'checkbox' : 'radio'}
                    aria-checked={picked}
                    disabled={submitted}
                    onClick={() => (q.type === 'multi' ? setChoices((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i])) : setChoice(i))}
                    className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-[15px] transition ${cls}`}
                  >
                    <span
                      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center border text-xs font-bold ${q.type === 'multi' ? 'rounded-md' : 'rounded-full'} ${
                        submitted && isAns ? 'border-emerald-500 bg-emerald-500 text-white' : submitted && picked ? 'border-rose-500 bg-rose-500 text-white' : picked ? 'border-accent-500 bg-accent-500 text-white' : 'border-slate-300 dark:border-slate-600'
                      }`}
                      aria-hidden="true"
                    >
                      {submitted && isAns ? <Icon name="check" className="h-3.5 w-3.5" /> : submitted && picked ? <Icon name="x" className="h-3.5 w-3.5" /> : mark}
                    </span>
                    <span className="min-w-0 flex-1">{R(label)}</span>
                  </button>
                  {submitted && !isAns && why && (
                    <div className="animate-fadeUp ml-9 mt-1 rounded-lg px-3 py-1.5 text-sm text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-rose-600 dark:text-rose-400">Why not {mark}: </span>
                      {R(why)}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {q.type === 'match' && (
          <div className="mt-4 space-y-2">
            {q.pairs.map((p, i) => {
              const ok = submitted && pairs[i] === i
              return (
                <label key={i} className={`grid gap-2 rounded-xl border px-4 py-3 text-[15px] sm:grid-cols-2 sm:items-center ${submitted ? (ok ? 'border-emerald-500' : 'border-rose-500') : 'border-slate-200 dark:border-slate-700'}`}>
                  <span>{R(p.left)}</span>
                  <select className="input" disabled={submitted} value={pairs[i] ?? ''} onChange={(e) => setPairs((x) => ({ ...x, [i]: Number(e.target.value) }))}>
                    <option value="" disabled>
                      Choose…
                    </option>
                    {pairOrder.map((r) => (
                      <option key={r} value={r}>
                        {q.pairs[r].right}
                      </option>
                    ))}
                  </select>
                  {submitted && !ok && <span className="text-sm text-slate-600 sm:col-span-2 dark:text-slate-400">Answer: {R(p.right)}</span>}
                </label>
              )
            })}
          </div>
        )}

        {q.type === 'num' && (
          <div className="mt-4">
            <label className="mb-1 block text-sm font-semibold" htmlFor={id}>
              Your answer {q.unit ? <span className="font-normal text-slate-500">({q.unit})</span> : null}
            </label>
            <input id={id} className="input max-w-sm font-mono" inputMode="decimal" autoComplete="off" placeholder="e.g. 2.5" value={text} disabled={submitted} onChange={(e) => setText(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">
              Type a number. {q.tolerance ? `Answers within ±${q.tolerance} are accepted. ` : ''}
              {q.absOk ? 'You can include or leave out the minus sign.' : ''}
            </p>
          </div>
        )}

        {q.type === 'short' && (
          <div className="mt-4">
            <label className="mb-1 block text-sm font-semibold" htmlFor={id}>
              Your answer <span className="font-normal text-slate-500">(optional: jot it down, then compare)</span>
            </label>
            <textarea id={id} className="input min-h-[110px] text-[15px]" value={text} disabled={revealed} onChange={(e) => setText(e.target.value)} placeholder="Write your answer in your own words…" />
            {revealed && (
              <div className="animate-fadeUp mt-4 rounded-xl border border-accent-200 bg-accent-50 px-4 py-3 dark:border-accent-800 dark:bg-accent-950/40">
                <div className="mb-1 text-sm font-bold text-accent-700 dark:text-accent-300">Model answer</div>
                <div className="whitespace-pre-line text-[15px] leading-7">{R(q.modelAnswer)}</div>
                {q.keyPoints && (
                  <>
                    <div className="mb-1 mt-3 text-sm font-bold">Key points a marker looks for</div>
                    <ul className="list-disc space-y-1 pl-5 text-[15px]">
                      {q.keyPoints.map((k, i) => (
                        <li key={i}>{R(k)}</li>
                      ))}
                    </ul>
                  </>
                )}
                {!submitted && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">How did you go?</span>
                    <button type="button" className="btn-primary" onClick={() => finish(true, { type: 'self', value: true })}>
                      <Icon name="check" className="h-4 w-4" /> I covered the key points
                    </button>
                    <button type="button" className="btn-ghost" onClick={() => finish(false, { type: 'self', value: false })}>
                      <Icon name="x" className="h-4 w-4" /> I missed some
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {!submitted && !revealed && (
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" className="btn-primary" disabled={!canSubmit}>
              {q.type === 'short' ? 'Show model answer' : 'Check answer'}
            </button>
            {q.type === 'num' && q.steps && (
              <button type="button" className="btn-ghost" onClick={() => setShowHint((s) => !s)}>
                <Icon name="bulb" className="h-4 w-4" /> {showHint ? 'Hide hint' : 'Hint'}
              </button>
            )}
          </div>
        )}
        {!submitted && showHint && q.type === 'num' && q.steps && (
          <div className="animate-fadeUp mt-3 rounded-lg bg-amber-50 px-4 py-2 text-sm dark:bg-amber-950/30">
            <strong>First step:</strong> {R(q.steps[0])}
          </div>
        )}

        {submitted && (
          <div
            role="status"
            className={`animate-fadeUp mt-5 rounded-xl border px-4 py-3 ${result ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40' : 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40'}`}
          >
            <div className={`flex flex-wrap items-center gap-2 font-bold ${result ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
              <Icon name={result ? 'check' : 'x'} className="h-5 w-5" />
              {q.type === 'short' ? (result ? 'Marked as covered.' : 'Marked to review again.') : result ? 'Correct!' : 'Not quite.'}
              {q.type === 'num' && (
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Answer: {q.answer.toLocaleString('en-AU')}
                  {q.unit ? ` ${q.unit}` : ''}
                </span>
              )}
              {q.type === 'mcq' && !result && <span className="font-semibold text-slate-700 dark:text-slate-200">Answer: {letter(order.indexOf(q.answer))}</span>}
              {q.type === 'tf' && !result && <span className="font-semibold text-slate-700 dark:text-slate-200">Answer: {q.answer ? 'True' : 'False'}</span>}
            </div>
            {q.type === 'num' && q.steps && (
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                {q.steps.map((s, i) => (
                  <li key={i}>{R(s)}</li>
                ))}
              </ol>
            )}
            <p className="mt-2 whitespace-pre-line text-[15px] leading-7">
              <span className="font-semibold">Explanation: </span>
              {R(q.explanation)}
            </p>
            {q.note && (
              <p className="mt-2 flex gap-2 rounded-lg bg-orange-100 px-3 py-2 text-sm text-orange-800 dark:bg-orange-950/50 dark:text-orange-200">
                <Icon name="flag" className="mt-0.5 h-4 w-4 shrink-0" /> <span>{R(q.note)}</span>
              </p>
            )}
          </div>
        )}
        {submitted && footer && <div className="mt-5">{footer}</div>}
      </form>
    </div>
  )
}
