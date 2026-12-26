import { useId, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import type { CalloutVariant } from '@/content/schema/blocks'

const CALLOUT: Record<CalloutVariant, { box: string; head: string; icon: IconName; label: string }> = {
  info: { box: 'border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40', head: 'text-sky-700 dark:text-sky-300', icon: 'bulb', label: 'Note' },
  tip: { box: 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40', head: 'text-emerald-700 dark:text-emerald-300', icon: 'bulb', label: 'Tip' },
  warn: { box: 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40', head: 'text-amber-700 dark:text-amber-300', icon: 'alert', label: 'Careful' },
  mistake: { box: 'border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40', head: 'text-rose-700 dark:text-rose-300', icon: 'alert', label: 'Common mistake' },
  lecture: { box: 'border-l-4 border-black bg-white/60 dark:border-white dark:bg-white/10', head: 'text-black dark:text-white', icon: 'book', label: 'From the lecture' },
  extra: { box: 'border-dashed border-neutral-400 bg-white/40 dark:border-neutral-600 dark:bg-black/30', head: 'text-neutral-700 dark:text-neutral-300', icon: 'bulb', label: 'Extra explanation (not from the slides)' },
  quiz: { box: 'border-accent-200 bg-accent-50 dark:border-accent-900 dark:bg-accent-950/40', head: 'text-accent-700 dark:text-accent-300', icon: 'quiz', label: 'Quiz tip' },
  slide: { box: 'border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/40', head: 'text-orange-700 dark:text-orange-300', icon: 'flag', label: 'Note about the slides' },
}

export function Callout({ variant = 'info', title, children }: { variant?: CalloutVariant; title?: ReactNode; children: ReactNode }) {
  const s = CALLOUT[variant]
  return (
    <aside className={`my-4 rounded-xl border px-4 py-3 ${s.box}`}>
      <div className={`mb-1 flex items-center gap-2 text-sm font-bold ${s.head}`}>
        <Icon name={s.icon} className="h-4 w-4 shrink-0" />
        {title ?? s.label}
      </div>
      <div className="text-[15px] leading-7 text-slate-700 dark:text-slate-300 [&_p]:my-1.5">{children}</div>
    </aside>
  )
}

export function Collapsible({ title, children, defaultOpen = false, tone = 'default' }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean; tone?: 'default' | 'answer' }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  const toneCls = tone === 'answer' ? 'border-emerald-200 dark:border-emerald-900' : 'border-slate-200 dark:border-slate-800'
  return (
    <div className={`my-3 rounded-xl border ${toneCls}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/60"
      >
        <span>{title}</span>
        <Icon name="down" className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={id} className="animate-fadeUp border-t border-slate-200 px-4 pb-3 pt-1 dark:border-slate-800">
          {children}
        </div>
      )}
    </div>
  )
}

const BADGE_TONES = {
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  accent: 'bg-accent-100 text-accent-700 dark:bg-accent-900/60 dark:text-accent-200',
  green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300',
  sky: 'bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300',
} as const

export function Badge({ children, tone = 'slate', className = '' }: { children: ReactNode; tone?: keyof typeof BADGE_TONES; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE_TONES[tone]} ${className}`}>{children}</span>
}

export function ProgressRing({ value, size = 64, stroke = 7, label, onDark = false }: { value: number; size?: number; stroke?: number; label?: ReactNode; onDark?: boolean }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(v)}% complete`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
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
          strokeDashoffset={c - (c * v) / 100}
          className={`transition-all duration-500 ${onDark ? 'text-white' : 'text-black dark:text-white'}`}
        />
      </svg>
      <span className="absolute text-sm font-bold">{label ?? `${Math.round(v)}%`}</span>
    </div>
  )
}

export function Bar({ value, className = '', label }: { value: number; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={`glass-well h-2 w-full overflow-hidden rounded-full ${className}`} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full rounded-full bg-gradient-to-b from-neutral-600 to-black transition-all duration-500 dark:from-white dark:to-neutral-300" style={{ width: `${v}%` }} />
    </div>
  )
}

/** Labelled source tag so lecture content and Claude's additions are always distinguishable. */
export function Source({ children, extra = false }: { children: ReactNode; extra?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${extra ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300'}`}
    >
      <Icon name={extra ? 'bulb' : 'book'} className="h-3 w-3" />
      {children}
    </span>
  )
}

export function PageHeader({ eyebrow, title, children, actions }: { eyebrow?: ReactNode; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <div className="mb-1 text-xs font-bold uppercase tracking-wider text-accent-600 dark:text-accent-400">{eyebrow}</div>}
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {children && <div className="mt-2 text-[15px] leading-7 text-slate-600 dark:text-slate-400">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800 ${className}`} aria-hidden="true" />
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }: { title?: string; message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card border-rose-200 p-6 dark:border-rose-900">
      <div className="flex items-center gap-2 font-bold text-rose-700 dark:text-rose-300">
        <Icon name="alert" /> {title}
      </div>
      {message && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{message}</p>}
      {onRetry && (
        <button type="button" className="btn-soft mt-4" onClick={onRetry}>
          <Icon name="redo" className="h-4 w-4" /> Try again
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon = 'book', title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center p-10 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-50 text-accent-600 dark:bg-accent-900/40 dark:text-accent-300">
        <Icon name={icon} />
      </div>
      <h2 className="mt-4 text-lg font-bold">{title}</h2>
      {children && <div className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">{children}</div>}
    </div>
  )
}
