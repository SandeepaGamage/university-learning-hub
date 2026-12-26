/**
 * Shared teaching components used across units: accounting layouts (journal, T-account, statement),
 * comparison and info layouts, step flows and practice games. All text arrives as safe inline
 * markup or lesson blocks; nothing is rendered as HTML.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { Icon } from '@/components/Icon'
import { Source } from '@/components/ui'
import { renderInline } from '@/content/inline'
import { Blocks } from '@/features/lesson/BlockRenderer'
import { money } from './money'
import type {
  ClickSortProps,
  ExplorerProps,
  FlowProps,
  InfoGridProps,
  JournalProps,
  OrderGameProps,
  Rich,
  SorterProps,
  StatementProps,
  TAccountProps,
  VSProps,
} from './teaching.schema'

const R = (text: string | undefined) => (text ? renderInline(text) : null)

function RichView({ value }: { value: Rich }) {
  return typeof value === 'string' ? <>{renderInline(value)}</> : <Blocks blocks={value.blocks} />
}

/** Deterministic shuffle so a practice game shows the same order on every visit. */
function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr]
  let s = seed
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280
    const j = Math.floor((s / 233280) * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Source label and optional intro shown at the top of practice games (their title is in the card header). */
function GameHead({ source, extra, intro }: { source: string; extra: boolean; intro?: string }) {
  return (
    <>
      <div className="mb-2 flex justify-end">
        <Source extra={extra}>{source}</Source>
      </div>
      {intro && <div className="mb-3 text-[15px] leading-7 text-slate-700 dark:text-slate-300">{R(intro)}</div>}
    </>
  )
}

// ---------- Accounting ----------

export function Journal({ entries, title = 'General journal' }: JournalProps) {
  return (
    <div className="tbl-wrap prose-lesson">
      <table className="min-w-[440px]">
        <caption className="mb-1 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{R(title)}</caption>
        <thead>
          <tr>
            <th className="w-16">Date</th>
            <th>Account titles and explanation</th>
            <th className="num w-24">Debit $</th>
            <th className="num w-24">Credit $</th>
          </tr>
        </thead>
        <tbody>
          {entries.flatMap((e, ei) => [
            ...e.lines.map((l, i) => (
              <tr key={`${ei}-${i}`}>
                <td className="whitespace-nowrap align-top text-slate-500">{i === 0 ? e.date : ''}</td>
                <td className={l.cr != null ? 'pl-8' : ''}>
                  {R(l.acc)}
                  {l.tag && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500 dark:bg-slate-800">{l.tag}</span>}
                </td>
                <td className="num whitespace-nowrap">{l.dr != null ? money(l.dr) : ''}</td>
                <td className="num whitespace-nowrap">{l.cr != null ? money(l.cr) : ''}</td>
              </tr>
            )),
            e.note ? (
              <tr key={`${ei}-note`}>
                <td />
                <td colSpan={3} className="text-[13px] italic text-slate-500">
                  {R(e.note)}
                </td>
              </tr>
            ) : null,
          ])}
        </tbody>
      </table>
    </div>
  )
}

const TONE: Record<string, string> = { a: 'border-sky-400', l: 'border-amber-400', o: 'border-violet-400', r: 'border-emerald-400', e: 'border-rose-400' }

function TRow({ item, bold }: { item?: (string | number)[]; bold?: boolean }) {
  if (!item) return <div className="h-6" />
  return (
    <div className={`flex h-6 items-center justify-between gap-2 ${bold ? 'font-bold' : ''}`}>
      <span className="truncate text-xs text-slate-500">{R(String(item[0]))}</span>
      <span className="font-mono tabular-nums">{item.length > 1 ? money(item[1]) : ''}</span>
    </div>
  )
}

export function TAccount({ title, dr = [], cr = [], bal, tone }: TAccountProps) {
  const rows = Math.max(dr.length, cr.length, 1)
  const toneCls = (tone && TONE[tone]) || 'border-slate-400'
  return (
    <div className="my-4 inline-block min-w-[220px] max-w-full rounded-xl border border-slate-200 bg-white/60 p-3 text-sm dark:border-slate-800 dark:bg-slate-900">
      <div className={`border-b-2 pb-1 text-center font-bold ${toneCls}`}>{R(title)}</div>
      <div className="grid grid-cols-2">
        <div className={`border-r-2 pr-2 ${toneCls}`}>
          <div className="py-0.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">Debit</div>
          {Array.from({ length: rows }, (_, i) => (
            <TRow key={i} item={dr[i]} />
          ))}
        </div>
        <div className="pl-2">
          <div className="py-0.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">Credit</div>
          {Array.from({ length: rows }, (_, i) => (
            <TRow key={i} item={cr[i]} />
          ))}
        </div>
      </div>
      {bal && (
        <div className="mt-1 grid grid-cols-2 border-t border-slate-300 pt-1 font-bold dark:border-slate-700">
          <div className="pr-2">{bal.side === 'dr' && <TRow item={['Bal.', bal.amount]} bold />}</div>
          <div className="pl-2">{bal.side === 'cr' && <TRow item={['Bal.', bal.amount]} bold />}</div>
        </div>
      )}
    </div>
  )
}

export function Statement({ name, title, period, lines }: StatementProps) {
  return (
    <div className="my-4 overflow-x-auto">
      <div className="min-w-[340px] max-w-xl rounded-xl border border-slate-200 bg-white/60 text-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="rounded-t-xl bg-accent-700 px-4 py-2 text-center text-white">
          <div className="font-bold">{R(name)}</div>
          <div>{R(title)}</div>
          <div className="text-xs opacity-90">{R(period)}</div>
        </div>
        <div className="px-4 py-2">
          {lines.map((l, i) => (
            <div key={i} className={`grid grid-cols-[1fr_90px_100px] items-center gap-2 py-0.5 ${l.total ? 'font-bold' : ''} ${l.head ? 'pt-2 font-semibold text-slate-900 dark:text-white' : ''}`}>
              <span style={{ paddingLeft: `${(l.indent ?? 0) * 14}px` }}>{R(l.label)}</span>
              <span className={`text-right font-mono tabular-nums ${l.subLine ? 'border-b border-slate-400' : ''}`}>{l.sub != null ? money(l.sub) : ''}</span>
              <span className={`text-right font-mono tabular-nums ${l.line ? 'border-b border-slate-400' : ''} ${l.double ? 'border-b-4 border-double border-slate-500' : ''}`}>
                {l.amount != null ? money(l.amount) : ''}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------- Layouts ----------

export function InfoGrid({ items, cols = 2, source }: InfoGridProps) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div className="my-5">
      {source && (
        <div className="mb-2">
          <Source extra={source.startsWith('Extra')}>{source}</Source>
        </div>
      )}
      <div className={`grid gap-3 ${cols === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {items.map((it, i) => (
          <button
            type="button"
            key={i}
            onClick={() => it.more && setOpen(open === i ? null : i)}
            aria-expanded={it.more ? open === i : undefined}
            className={`rounded-xl border p-3 text-left transition ${it.more ? 'hover:border-accent-400' : 'cursor-default'} ${open === i ? 'border-accent-500 bg-accent-50/60 dark:bg-accent-950/30' : 'border-slate-200 dark:border-slate-800'}`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold text-slate-900 dark:text-white">{R(it.title)}</span>
              {it.tag && <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{R(it.tag)}</span>}
            </div>
            <div className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
              <RichView value={it.body} />
            </div>
            {it.more && open === i && (
              <div className="animate-fadeUp mt-2 border-t border-slate-200 pt-2 text-sm leading-6 dark:border-slate-700">
                <RichView value={it.more} />
              </div>
            )}
            {it.more && open !== i && <div className="mt-1 text-xs font-semibold text-accent-600 dark:text-accent-400">Tap for a beginner explanation</div>}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Flow({ steps, title, source = 'From the lecture', extra = false, numbered = true }: FlowProps) {
  const [i, setI] = useState(0)
  const s = steps[i]
  return (
    <div className="card my-6 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold">{R(title)}</div>
        <Source extra={extra}>{source}</Source>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label={title ?? 'Steps'}>
        {steps.map((st, k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={k === i}
            onClick={() => setI(k)}
            className={`min-w-[7.5rem] flex-1 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
              k === i
                ? 'border-accent-500 bg-accent-600 text-white'
                : k < i
                  ? 'border-accent-200 bg-accent-50 text-accent-800 dark:border-accent-900 dark:bg-accent-950/40 dark:text-accent-200'
                  : 'border-slate-200 hover:border-accent-400 dark:border-slate-700'
            }`}
          >
            <div className="font-mono text-[11px] font-bold opacity-75">{st.label ?? (numbered ? `Step ${k + 1}` : '')}</div>
            <div className="font-semibold leading-tight">{R(st.title)}</div>
          </button>
        ))}
      </div>
      <div key={i} className="animate-fadeUp mt-3 rounded-xl bg-slate-50 px-4 py-3 text-[15px] leading-7 dark:bg-slate-800/60 [&_p]:my-1">
        <div className="font-bold">{R(s.title)}</div>
        <RichView value={s.body} />
        {s.outputs && (
          <div className="mt-2 text-sm">
            <span className="font-semibold">Typical outputs: </span>
            {s.outputs.map((o, k) => (
              <span key={k}>
                {k > 0 && ' · '}
                {R(o)}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="mt-3 flex justify-between">
        <button type="button" className="btn-ghost" disabled={i === 0} onClick={() => setI(i - 1)}>
          <Icon name="chevron" className="h-4 w-4 rotate-180" /> Back
        </button>
        <button type="button" className="btn-soft" disabled={i === steps.length - 1} onClick={() => setI(i + 1)}>
          Next <Icon name="chevron" className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export function VS({ a, b, rows }: VSProps) {
  return (
    <div className="tbl-wrap prose-lesson">
      <table>
        <thead>
          <tr>
            <th>
              <span className="sr-only">Aspect</span>
            </th>
            <th>{R(a)}</th>
            <th>{R(b)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="font-semibold">{R(r[0])}</td>
              <td>{R(r[1])}</td>
              <td>{R(r[2])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------- Practice games ----------

function Result({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <p className={`animate-fadeUp !mb-0 !mt-2 text-sm ${ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>{children}</p>
}

export function Sorter({ intro, categories, items, source = 'Practice activity', extra = true }: SorterProps) {
  const [picks, setPicks] = useState<Record<number, string>>({})
  const done = Object.keys(picks).length
  const score = Object.entries(picks).filter(([i, c]) => items[Number(i)].answer === c).length
  const label = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.label])), [categories])
  return (
    <div>
      <GameHead source={source} extra={extra} intro={intro} />
      <ol className="space-y-3">
        {items.map((it, i) => {
          const pick = picks[i]
          const ok = pick === it.answer
          return (
            <li key={i} className={`rounded-xl border p-3 ${pick ? (ok ? 'border-emerald-300 dark:border-emerald-800' : 'border-rose-300 dark:border-rose-800') : 'border-slate-200 dark:border-slate-800'}`}>
              <div className="text-[15px]">
                <span className="mr-2 font-mono text-xs font-bold text-slate-400">{i + 1}</span>
                {R(it.text)}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {categories.map((c) => {
                  const isAns = pick && c.id === it.answer
                  const chosen = pick === c.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={!!pick}
                      aria-pressed={chosen}
                      onClick={() => setPicks((p) => ({ ...p, [i]: c.id }))}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        isAns
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : chosen
                            ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                            : 'border-slate-300 hover:border-accent-500 hover:text-accent-700 disabled:opacity-60 dark:border-slate-700 dark:hover:text-accent-300'
                      }`}
                    >
                      {R(c.label)}
                    </button>
                  )
                })}
              </div>
              {pick && (
                <Result ok={ok}>
                  <strong>{ok ? 'Correct.' : <>Not quite: it’s {R(label[it.answer])}.</>}</strong> {R(it.why)}
                </Result>
              )}
            </li>
          )
        })}
      </ol>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold" aria-live="polite">
          Score: {score} / {done} answered ({items.length} total)
        </span>
        <button type="button" className="btn-ghost" onClick={() => setPicks({})}>
          <Icon name="redo" className="h-4 w-4" /> Reset
        </button>
      </div>
    </div>
  )
}

export function ClickSort({ intro, items, cats, source = 'Extra activity', extra = true }: ClickSortProps) {
  const order = useMemo(() => shuffle(items.map((_, i) => i), items.length * 7 + 3), [items])
  const [placed, setPlaced] = useState<Record<number, string>>({})
  const remaining = order.filter((i) => placed[i] === undefined)
  const done = remaining.length === 0
  const score = Object.entries(placed).filter(([i, c]) => items[Number(i)].cat === c).length
  const current = remaining[0]
  const place = (cat: string) => current !== undefined && setPlaced((p) => ({ ...p, [current]: cat }))

  return (
    <div>
      <GameHead source={source} extra={extra} intro={intro} />
      <div aria-live="polite">
        {!done ? (
          <div className="rounded-xl border-2 border-dashed border-accent-300 bg-accent-50/60 px-4 py-3 text-[15px] font-medium dark:border-accent-800 dark:bg-accent-950/30">
            <div className="mb-1 text-xs font-bold uppercase tracking-wide text-accent-700 dark:text-accent-300">
              Item {Object.keys(placed).length + 1} of {items.length}: where does this belong?
            </div>
            {R(items[current].text)}
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 font-semibold dark:border-emerald-800 dark:bg-emerald-950/40">
            Finished: {score} / {items.length} correct.
            <button type="button" className="ml-2 underline" onClick={() => setPlaced({})}>
              Try again
            </button>
          </div>
        )}
      </div>
      <div className={`mt-3 grid gap-2 ${cats.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {cats.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              disabled={done}
              onClick={() => place(c.id)}
              className="w-full rounded-t-xl bg-slate-100 px-3 py-2 text-left text-sm font-bold transition hover:bg-accent-100 disabled:hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-accent-900/50"
            >
              {R(c.label)}
              {c.hint && <span className="block text-xs font-normal text-slate-500">{R(c.hint)}</span>}
            </button>
            <ul className="space-y-1 p-2">
              {Object.entries(placed)
                .filter(([, cat]) => cat === c.id)
                .map(([k]) => {
                  const it = items[Number(k)]
                  const ok = it.cat === c.id
                  return (
                    <li key={k} className={`animate-fadeUp rounded-lg px-2 py-1.5 text-sm ${ok ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200' : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'}`}>
                      <span className="flex gap-1.5">
                        <Icon name={ok ? 'check' : 'x'} className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          {R(it.text)}
                          {!ok && (
                            <span className="mt-0.5 block text-xs">
                              Belongs in: <strong>{R(cats.find((x) => x.id === it.cat)?.label)}</strong>
                              {it.why && <>. {R(it.why)}</>}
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
    </div>
  )
}

export function OrderGame({ intro, steps, source = 'Extra activity', extra = true, explain }: OrderGameProps) {
  const scrambled = useMemo(() => shuffle(steps.map((_, i) => i), steps.length * 11 + 5), [steps])
  const [picked, setPicked] = useState<number[]>([])
  const done = picked.length === steps.length
  const correct = picked.filter((v, i) => v === i).length
  return (
    <div>
      <GameHead source={source} extra={extra} intro={intro || 'Click the items in the correct order, starting with the first.'} />
      <ol className="mb-3 space-y-1.5">
        {picked.map((v, i) => (
          <li key={v} className={`animate-fadeUp flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${!done ? 'bg-slate-100 dark:bg-slate-800' : v === i ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-rose-50 dark:bg-rose-950/40'}`}>
            <span className="font-mono text-xs font-bold text-slate-500">{i + 1}</span>
            <span className="flex-1">{R(steps[v])}</span>
            {done && <Icon name={v === i ? 'check' : 'x'} className={`h-4 w-4 ${v === i ? 'text-emerald-600' : 'text-rose-600'}`} />}
          </li>
        ))}
      </ol>
      {!done ? (
        <div className="flex flex-wrap gap-2">
          {scrambled
            .filter((i) => !picked.includes(i))
            .map((i) => (
              <button key={i} type="button" onClick={() => setPicked((p) => [...p, i])} className="rounded-lg border border-slate-300 px-3 py-1.5 text-left text-sm hover:border-accent-400 hover:bg-accent-50 dark:border-slate-600 dark:hover:bg-accent-950/40">
                {R(steps[i])}
              </button>
            ))}
          {picked.length > 0 && (
            <button type="button" className="btn-ghost !py-1.5" onClick={() => setPicked((p) => p.slice(0, -1))}>
              Undo
            </button>
          )}
        </div>
      ) : (
        <div>
          <div className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700" aria-live="polite">
            <strong>
              {correct} / {steps.length} in the right place.
            </strong>{' '}
            {correct < steps.length && (
              <>
                The correct order is:{' '}
                {steps.map((s, i) => (
                  <span key={i}>
                    {i + 1}. {R(s)}
                    {i < steps.length - 1 ? ' → ' : ''}
                  </span>
                ))}
              </>
            )}
            {explain && <p className="mt-1 text-slate-600 dark:text-slate-400">{R(explain)}</p>}
          </div>
          <button type="button" className="btn-soft mt-2" onClick={() => setPicked([])}>
            Try again
          </button>
        </div>
      )}
    </div>
  )
}

export function Explorer({ intro, items, source = 'Lecture', extra = false }: ExplorerProps) {
  const [i, setI] = useState(0)
  const it = items[i]
  return (
    <div>
      <GameHead source={source} extra={extra} intro={intro} />
      <div className="flex flex-wrap gap-2" role="tablist">
        {items.map((x, k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={i === k}
            onClick={() => setI(k)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${i === k ? 'bg-accent-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`}
          >
            {R(x.label)}
          </button>
        ))}
      </div>
      <div key={i} role="tabpanel" className="prose-lesson animate-fadeUp mt-3 rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/60 [&_p]:my-1.5 [&_ul]:my-1.5">
        {it.sub && <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{R(it.sub)}</div>}
        <RichView value={it.body} />
      </div>
    </div>
  )
}
