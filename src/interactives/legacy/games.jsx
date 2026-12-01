import { useMemo, useState } from 'react'
import { Icon, Source } from './ui'

function shuffle(arr, seed = 1) {
  const a = [...arr]
  let s = seed
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280
    const j = Math.floor((s / 233280) * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function Shell({ title, source = 'Extra activity', extra = true, intro, children }) {
  return (
    <div className="card my-6 p-5 not-prose">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="target" className="h-4 w-4" /> {title}
        </div>
        <Source extra={extra}>{source}</Source>
      </div>
      {intro && <div className="mb-3 text-[15px] leading-7 text-slate-700 dark:text-slate-300">{intro}</div>}
      {children}
    </div>
  )
}

/**
 * Sort items into categories. items: [{ text, cat, why? }], cats: [{ id, label, hint? }]
 * Pick an item, then pick the category. Each placement is checked straight away.
 */
export function ClickSort({ title, intro, items, cats, source, extra = true, cols }) {
  const order = useMemo(() => shuffle(items.map((_, i) => i), items.length * 7 + 3), [items])
  const [placed, setPlaced] = useState({}) // idx -> cat chosen
  const [active, setActive] = useState(null)
  const remaining = order.filter((i) => placed[i] === undefined)
  const done = remaining.length === 0
  const score = Object.entries(placed).filter(([i, c]) => items[i].cat === c).length
  const current = active ?? remaining[0]

  const place = (cat) => {
    if (current === undefined) return
    setPlaced((p) => ({ ...p, [current]: cat }))
    setActive(null)
  }

  return (
    <Shell title={title} intro={intro} source={source} extra={extra}>
      {!done ? (
        <div className="rounded-xl border-2 border-dashed border-brand-300 bg-brand-50/60 px-4 py-3 text-[15px] font-medium dark:border-brand-800 dark:bg-brand-950/30">
          <div className="mb-1 text-xs font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300">
            Item {Object.keys(placed).length + 1} of {items.length}: where does this belong?
          </div>
          {items[current].text}
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 font-semibold dark:border-emerald-800 dark:bg-emerald-950/40">
          Finished: {score} / {items.length} correct.{' '}
          <button className="ml-2 underline" onClick={() => setPlaced({})}>
            Try again
          </button>
        </div>
      )}
      <div className={`mt-3 grid gap-2 ${cols || (cats.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}`}>
        {cats.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              disabled={done}
              onClick={() => place(c.id)}
              className="w-full rounded-t-xl bg-slate-100 px-3 py-2 text-left text-sm font-bold transition hover:bg-brand-100 disabled:hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-brand-900/50"
            >
              {c.label}
              {c.hint && <span className="block text-xs font-normal text-slate-500">{c.hint}</span>}
            </button>
            <ul className="space-y-1 p-2">
              {Object.entries(placed)
                .filter(([, cat]) => cat === c.id)
                .map(([i]) => {
                  const ok = items[i].cat === c.id
                  return (
                    <li key={i} className={`animate-fadeUp rounded-lg px-2 py-1.5 text-sm ${ok ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200' : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'}`}>
                      <span className="flex gap-1.5">
                        <Icon name={ok ? 'check' : 'x'} className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          {items[i].text}
                          {!ok && (
                            <span className="mt-0.5 block text-xs">
                              Belongs in: <strong>{cats.find((x) => x.id === items[i].cat).label}</strong>
                              {items[i].why ? `. ${items[i].why}` : ''}
                            </span>
                          )}
                        </span>
                      </span>
                    </li>
                  )
                })}
            </ul>
          </div>
        ))}
      </div>
    </Shell>
  )
}

/** Put steps in the right order. steps: [string] in the correct order. */
export function OrderGame({ title, intro, steps, source, extra = true, explain }) {
  const scrambled = useMemo(() => shuffle(steps.map((_, i) => i), steps.length * 11 + 5), [steps])
  const [picked, setPicked] = useState([])
  const done = picked.length === steps.length
  const correctCount = picked.filter((v, i) => v === i).length
  return (
    <Shell title={title} intro={intro || 'Click the items in the correct order, starting with the first.'} source={source} extra={extra}>
      <ol className="mb-3 space-y-1.5">
        {picked.map((v, i) => (
          <li key={v} className={`animate-fadeUp flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${!done ? 'bg-slate-100 dark:bg-slate-800' : v === i ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-rose-50 dark:bg-rose-950/40'}`}>
            <span className="font-mono text-xs font-bold text-slate-500">{i + 1}</span>
            <span className="flex-1">{steps[v]}</span>
            {done && <Icon name={v === i ? 'check' : 'x'} className={`h-4 w-4 ${v === i ? 'text-emerald-600' : 'text-rose-600'}`} />}
          </li>
        ))}
      </ol>
      {!done ? (
        <div className="flex flex-wrap gap-2">
          {scrambled
            .filter((i) => !picked.includes(i))
            .map((i) => (
              <button key={i} type="button" onClick={() => setPicked((p) => [...p, i])} className="rounded-lg border border-slate-300 px-3 py-1.5 text-left text-sm hover:border-brand-400 hover:bg-brand-50 dark:border-slate-600 dark:hover:bg-brand-950/40">
                {steps[i]}
              </button>
            ))}
          {picked.length > 0 && (
            <button className="btn-ghost !py-1.5" onClick={() => setPicked((p) => p.slice(0, -1))}>
              Undo
            </button>
          )}
        </div>
      ) : (
        <div>
          <div className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
            <strong>
              {correctCount} / {steps.length} in the right place.
            </strong>{' '}
            {correctCount < steps.length && (
              <>
                The correct order is:{' '}
                {steps.map((s, i) => (
                  <span key={s}>
                    {i + 1}. {s}
                    {i < steps.length - 1 ? ' → ' : ''}
                  </span>
                ))}
              </>
            )}
            {explain && <p className="mt-1 text-slate-600 dark:text-slate-400">{explain}</p>}
          </div>
          <button className="btn-soft mt-2" onClick={() => setPicked([])}>
            Try again
          </button>
        </div>
      )}
    </Shell>
  )
}

/** Clickable list of stages/items that reveals detail. items: [{ label, sub?, body }] */
export function Explorer({ title, intro, items, source = 'Lecture', extra = false, color = 'bg-brand-600' }) {
  const [i, setI] = useState(0)
  return (
    <Shell title={title} intro={intro} source={source} extra={extra}>
      <div className="flex flex-wrap gap-2" role="tablist">
        {items.map((it, k) => (
          <button
            key={it.label}
            role="tab"
            aria-selected={i === k}
            onClick={() => setI(k)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${i === k ? `${color} text-white` : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`}
          >
            {it.label}
          </button>
        ))}
      </div>
      <div key={i} className="animate-fadeUp mt-3 rounded-xl bg-slate-50 px-4 py-3 text-[15px] leading-7 dark:bg-slate-800/60 [&_p]:my-1.5 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5">
        {items[i].sub && <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{items[i].sub}</div>}
        {items[i].body}
      </div>
    </Shell>
  )
}

export { Shell }
