import { useState } from 'react'

export function Icon({ name, className = 'h-5 w-5' }) {
  const paths = {
    home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 0v16M8 7h7',
    quiz: 'M9 9a3 3 0 1 1 4 2.83c-.6.3-1 .9-1 1.57V14m0 3h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    cards: 'M7 4h11a2 2 0 0 1 2 2v11M4 8h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
    abc: 'M4 18 8 6l4 12M5.5 14h5M14 6h4a2.5 2.5 0 0 1 0 5h-4zm0 5h4.5a2.5 2.5 0 0 1 0 5H14z',
    sigma: 'M18 5H6l6 7-6 7h12',
    compare: 'M8 3v18M16 3v18M3 8h5M16 16h5',
    notes: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
    redo: 'M4 4v6h6M20 20v-6h-6M5 15a7 7 0 0 0 13 2M19 9A7 7 0 0 0 6 7',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm9 3-4.35-4.35',
    sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42',
    moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
    menu: 'M4 6h16M4 12h16M4 18h16',
    x: 'M6 6l12 12M18 6 6 18',
    check: 'M5 13l4 4L19 7',
    chevron: 'M9 6l6 6-6 6',
    down: 'M6 9l6 6 6-6',
    play: 'M8 5v14l11-7z',
    bulb: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
    alert: 'M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
    shuffle: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
    trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
    calc: 'M5 3h14v18H5zM8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h2M16 15v3',
    flag: 'M4 22V4m0 0h12l-2 4 2 4H4',
    chart: 'M3 3v18h18M7 15l4-4 3 3 5-6',
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={paths[name] || paths.book} />
    </svg>
  )
}

const calloutStyles = {
  info: ['border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40', 'text-sky-700 dark:text-sky-300', 'bulb'],
  tip: ['border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40', 'text-emerald-700 dark:text-emerald-300', 'bulb'],
  warn: ['border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40', 'text-amber-700 dark:text-amber-300', 'alert'],
  mistake: ['border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40', 'text-rose-700 dark:text-rose-300', 'alert'],
  lecture: ['border-indigo-200 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/40', 'text-indigo-700 dark:text-indigo-300', 'book'],
  extra: ['border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/40', 'text-violet-700 dark:text-violet-300', 'bulb'],
  quiz: ['border-brand-200 bg-brand-50 dark:border-brand-900 dark:bg-brand-950/40', 'text-brand-700 dark:text-brand-300', 'quiz'],
  slide: ['border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/40', 'text-orange-700 dark:text-orange-300', 'flag'],
}

export function Callout({ type = 'info', title, children }) {
  const [box, head, icon] = calloutStyles[type] || calloutStyles.info
  return (
    <div className={`my-4 rounded-xl border px-4 py-3 ${box}`}>
      {title && (
        <div className={`mb-1 flex items-center gap-2 text-sm font-bold ${head}`}>
          <Icon name={icon} className="h-4 w-4 shrink-0" />
          {title}
        </div>
      )}
      <div className="text-[15px] leading-7 text-slate-700 dark:text-slate-300 [&_p]:my-1.5">{children}</div>
    </div>
  )
}

export function Collapsible({ title, children, defaultOpen = false, tone = 'default' }) {
  const [open, setOpen] = useState(defaultOpen)
  const toneCls = tone === 'answer' ? 'border-emerald-200 dark:border-emerald-900' : 'border-slate-200 dark:border-slate-800'
  return (
    <div className={`my-3 rounded-xl border ${toneCls}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/60"
      >
        <span>{title}</span>
        <Icon name="down" className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="animate-fadeUp border-t border-slate-200 px-4 pb-3 pt-1 dark:border-slate-800">{children}</div>}
    </div>
  )
}

export function Badge({ children, tone = 'slate', className = '' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    brand: 'bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-200',
    green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
    rose: 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300',
    violet: 'bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300',
    sky: 'bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300',
  }
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}>{children}</span>
}

export function ProgressRing({ value, size = 64, stroke = 7, label, onDark = false }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeWidth={stroke} fill="none" className={onDark ? 'text-white/20' : 'text-slate-200 dark:text-slate-800'} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="currentColor"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.min(100, value)) / 100}
          className={`transition-all duration-500 ${onDark ? 'text-white' : 'text-brand-600 dark:text-brand-400'}`}
        />
      </svg>
      <span className="absolute text-sm font-bold">{label ?? `${value}%`}</span>
    </div>
  )
}

export function Bar({ value, className = '' }) {
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 ${className}`}>
      <div className="h-full rounded-full bg-brand-600 transition-all duration-500 dark:bg-brand-400" style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  )
}

/** Labelled source tag so lecture content and Claude's additions are always distinguishable. */
export function Source({ children, extra = false }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${extra ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300'}`}>
      <Icon name={extra ? 'bulb' : 'book'} className="h-3 w-3" />
      {children}
    </span>
  )
}

/**
 * The 7-part teaching block used for every important concept:
 * meaning → why → how to identify → everyday example → business example → quiz question → how to answer.
 */
export function Concept({ title, source, meaning, why, identify, everyday, business, quiz, answer }) {
  const parts = [
    ['In everyday language', meaning, 'bg-brand-600'],
    ['Why it exists / why it matters', why, 'bg-sky-600'],
    ['How to spot it', identify, 'bg-teal-600'],
    ['Everyday example', everyday, 'bg-emerald-600'],
    ['Business example', business, 'bg-amber-600'],
  ].filter((p) => p[1])
  return (
    <div className="card my-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/60">
        <h4 className="!m-0 text-base font-bold">{title}</h4>
        {source && <Source>{source}</Source>}
      </div>
      <ol className="!my-0 !list-none space-y-4 !pl-0 px-5 py-4">
        {parts.map(([label, body, color], i) => (
          <li key={label} className="flex gap-3">
            <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${color}`}>{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
              <div className="[&>p:first-child]:mt-1">{typeof body === 'string' ? <p>{body}</p> : body}</div>
            </div>
          </li>
        ))}
      </ol>
      {quiz && (
        <div className="border-t border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="text-xs font-bold uppercase tracking-wide text-brand-600 dark:text-brand-300">How it could appear in a quiz</div>
          <div className="[&>p:first-child]:mt-1">{typeof quiz === 'string' ? <p>{quiz}</p> : quiz}</div>
          {answer && (
            <Collapsible title="Show how to answer it" tone="answer">
              {typeof answer === 'string' ? <p>{answer}</p> : answer}
            </Collapsible>
          )}
        </div>
      )}
    </div>
  )
}

/** Worked example revealed one step at a time. */
export function Steps({ title, problem, steps, result, source }) {
  const [shown, setShown] = useState(0)
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
          <Icon name="calc" className="h-4 w-4" /> Worked example{title ? `: ${title}` : ''}
        </div>
        {source && <Source extra={source === 'Extra example'}>{source}</Source>}
      </div>
      <div className="[&>p:first-child]:mt-0">{problem}</div>
      <ol className="!my-3 !list-none space-y-2 !pl-0">
        {steps.slice(0, shown).map((s, i) => (
          <li key={i} className="animate-fadeUp flex gap-3 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
            <span className="font-mono text-xs font-bold text-slate-400">{i + 1}</span>
            <div className="min-w-0 flex-1 [&_p]:my-0">{s}</div>
          </li>
        ))}
      </ol>
      {shown >= steps.length && result && (
        <div className="animate-fadeUp rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 font-medium dark:border-emerald-800 dark:bg-emerald-950/40">{result}</div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {shown < steps.length ? (
          <>
            <button className="btn-soft" onClick={() => setShown((n) => n + 1)}>
              {shown === 0 ? 'Start solving' : 'Next step'}
            </button>
            <button className="btn-ghost" onClick={() => setShown(steps.length)}>
              Show all
            </button>
          </>
        ) : (
          <button className="btn-ghost" onClick={() => setShown(0)}>
            Hide steps and try again
          </button>
        )}
      </div>
    </div>
  )
}

export function Formula({ children, note }) {
  return (
    <div>
      <div className="formula">{children}</div>
      {note && <p className="-mt-1 text-center text-sm text-slate-500">{note}</p>}
    </div>
  )
}

export function TermList({ items }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map((t) => (
        <div key={t.term} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <dt className="font-semibold text-slate-900 dark:text-white">{t.term}</dt>
          <dd className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">{t.def}</dd>
        </div>
      ))}
    </dl>
  )
}

export function PageHeader({ eyebrow, title, children, right }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">{eyebrow}</div>}
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {children && <div className="mt-2 max-w-3xl text-slate-600 dark:text-slate-400">{children}</div>}
      </div>
      {right}
    </div>
  )
}
