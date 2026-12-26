// Reusable accounting layouts: journal entries, T-accounts, simple statements and wide tables.

export const money = (v, { dollar = false, dp } = {}) => {
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'string') return v
  const d = dp ?? (Number.isInteger(v) ? 0 : 2)
  const s = Math.abs(v).toLocaleString('en-AU', { minimumFractionDigits: d, maximumFractionDigits: d })
  return `${v < 0 ? '(' : ''}${dollar ? '$' : ''}${s}${v < 0 ? ')' : ''}`
}

/** Scrollable table wrapper so wide accounting tables never break the page on mobile. */
export function Table({ head, rows, numCols = [], foot, caption, small = false }) {
  const isNum = (i) => numCols.includes(i)
  return (
    <div className="tbl-wrap">
      <table className={small ? 'text-[13px]' : ''}>
        {caption && <caption className="mb-1 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{caption}</caption>}
        {head && (
          <thead>
            <tr>
              {head.map((h, i) => (
                <th key={i} className={isNum(i) ? 'num' : ''}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, i) => (
                <td key={i} className={isNum(i) ? 'num whitespace-nowrap' : ''}>
                  {typeof c === 'number' ? money(c) : c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {foot && (
          <tfoot>
            <tr className="font-bold">
              {foot.map((c, i) => (
                <td key={i} className={isNum(i) ? 'num whitespace-nowrap' : ''}>
                  {typeof c === 'number' ? money(c) : c}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

/**
 * General journal. entries: [{ date, lines: [{ acc, dr?, cr?, tag? }], note }]
 * Credit lines are indented, exactly like a hand-written journal.
 */
export function Journal({ entries, title = 'General journal' }) {
  return (
    <div className="tbl-wrap">
      <table className="min-w-[440px]">
        <caption className="mb-1 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</caption>
        <thead>
          <tr>
            <th className="w-16">Date</th>
            <th>Account titles and explanation</th>
            <th className="num w-24">Debit $</th>
            <th className="num w-24">Credit $</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e, ei) => (
            <JournalRows key={ei} e={e} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function JournalRows({ e }) {
  return (
    <>
      {e.lines.map((l, i) => (
        <tr key={i}>
          <td className="whitespace-nowrap align-top text-slate-500">{i === 0 ? e.date : ''}</td>
          <td className={l.cr != null ? 'pl-8' : ''}>
            {l.acc}
            {l.tag && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500 dark:bg-slate-800">{l.tag}</span>}
          </td>
          <td className="num whitespace-nowrap">{l.dr != null ? money(l.dr) : ''}</td>
          <td className="num whitespace-nowrap">{l.cr != null ? money(l.cr) : ''}</td>
        </tr>
      ))}
      {e.note && (
        <tr>
          <td />
          <td colSpan={3} className="text-[13px] italic text-slate-500">
            {e.note}
          </td>
        </tr>
      )}
    </>
  )
}

/** A T-account. dr / cr: [[label, amount]]. bal: { side: 'dr'|'cr', amount } */
export function TAccount({ title, dr = [], cr = [], bal, tone }) {
  const rows = Math.max(dr.length, cr.length, 1)
  const toneCls = tone === 'a' ? 'border-sky-400' : tone === 'l' ? 'border-amber-400' : tone === 'o' ? 'border-violet-400' : tone === 'r' ? 'border-emerald-400' : tone === 'e' ? 'border-rose-400' : 'border-slate-400'
  return (
    <div className="min-w-[200px] rounded-xl border border-slate-200 bg-white/60 p-3 text-sm dark:border-slate-800 dark:bg-slate-900">
      <div className={`border-b-2 pb-1 text-center font-bold ${toneCls}`}>{title}</div>
      <div className="grid grid-cols-2">
        <div className={`border-r-2 pr-2 ${toneCls}`}>
          <div className="py-0.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">Debit</div>
          {Array.from({ length: rows }).map((_, i) => (
            <TRow key={i} item={dr[i]} />
          ))}
        </div>
        <div className="pl-2">
          <div className="py-0.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">Credit</div>
          {Array.from({ length: rows }).map((_, i) => (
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

function TRow({ item, bold }) {
  if (!item) return <div className="h-6" />
  return (
    <div className={`flex h-6 items-center justify-between gap-2 ${bold ? 'font-bold' : ''}`}>
      <span className="truncate text-xs text-slate-500">{item[0]}</span>
      <span className="font-mono tabular-nums">{money(item[1])}</span>
    </div>
  )
}

/**
 * A simple vertical financial statement.
 * lines: [{ label, amount?, sub?, indent?, total?, double? }]
 * `sub` puts the amount in the inner (left) column; otherwise it goes in the outer column.
 */
export function Statement({ name, title, period, lines }) {
  return (
    <div className="my-4 overflow-x-auto">
      <div className="min-w-[340px] max-w-xl rounded-xl border border-slate-200 bg-white/60 text-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="rounded-t-xl bg-brand-700 px-4 py-2 text-center text-white">
          <div className="font-bold">{name}</div>
          <div>{title}</div>
          <div className="text-xs opacity-90">{period}</div>
        </div>
        <div className="px-4 py-2">
          {lines.map((l, i) => (
            <div key={i} className={`grid grid-cols-[1fr_90px_100px] items-center gap-2 py-0.5 ${l.total ? 'font-bold' : ''} ${l.head ? 'pt-2 font-semibold text-slate-900 dark:text-white' : ''}`}>
              <span style={{ paddingLeft: `${(l.indent || 0) * 14}px` }}>{l.label}</span>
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

/** Coloured ALORE chip. */
export function Alore({ k, children }) {
  const c = {
    A: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
    L: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
    O: 'bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200',
    R: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
    E: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200',
  }[k]
  return <span className={`inline-block rounded px-1.5 py-0.5 text-xs font-bold ${c}`}>{children || k}</span>
}
