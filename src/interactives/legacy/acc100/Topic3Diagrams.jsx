import { useState } from 'react'
import { Icon, Source } from '../ui'
import { Journal, money } from '../acc'

// ---------- The five types of adjusting entry ----------
const TYPES = [
  {
    id: 'prepaid',
    name: 'Prepaid expense',
    group: 'Prepayment (deferral): cash moves FIRST',
    first: 'Pay cash in advance → record an ASSET (e.g. Prepaid rent).',
    later: 'As time passes, the asset is used up → move the used part to an EXPENSE.',
    original: { date: 'Earlier', lines: [{ acc: 'Prepaid rent (A+)', dr: 3000 }, { acc: 'Cash (A−)', cr: 3000 }], note: 'Paid 3 months’ rent in advance.' },
    adjust: { date: '30 Jun', lines: [{ acc: 'Rent expense (E+)', dr: 1000 }, { acc: 'Prepaid rent (A−)', cr: 1000 }], note: '(a) One month of rent used up.' },
    omit: 'Expenses too LOW → profit too HIGH. Assets (prepaid rent) too HIGH.',
    eg: 'Smart Touch Learning, adjustment (a). Supplies work the same way: (b) Supplies expense 100 / Supplies 100.',
  },
  {
    id: 'dep',
    name: 'Depreciation',
    group: 'Prepayment (deferral): cash moves FIRST',
    first: 'Buy a long-lived asset (furniture, building) → record an ASSET at cost.',
    later: 'Each period, spread part of the cost to DEPRECIATION EXPENSE, using a contra-asset account.',
    original: { date: 'Earlier', lines: [{ acc: 'Furniture (A+)', dr: 18000 }, { acc: 'Cash (A−)', cr: 18000 }], note: 'Bought furniture.' },
    adjust: { date: '30 Jun', lines: [{ acc: 'Depreciation expense—furniture (E+)', dr: 300 }, { acc: 'Accumulated depreciation—furniture (CA+)', cr: 300 }], note: '(c) One month’s depreciation. Building: (d) $200.' },
    omit: 'Expenses too LOW → profit too HIGH. Carrying amount of assets too HIGH. (Your slide 25 calls this an ethical issue.)',
    eg: 'Carrying amount = $18,000 − $300 = $17,700 (slide 13).',
  },
  {
    id: 'unearned',
    name: 'Unearned revenue',
    group: 'Prepayment (deferral): cash moves FIRST',
    first: 'Customer pays BEFORE the work is done → record a LIABILITY (Unearned service revenue).',
    later: 'As the work is done, the liability shrinks and REVENUE is earned.',
    original: { date: 'Earlier', lines: [{ acc: 'Cash (A+)', dr: 600 }, { acc: 'Unearned service revenue (L+)', cr: 600 }], note: 'Customer paid in advance.' },
    adjust: { date: '30 Jun', lines: [{ acc: 'Unearned service revenue (L−)', dr: 200 }, { acc: 'Service revenue (R+)', cr: 200 }], note: '(h) $200 of the work has now been done.' },
    omit: 'Revenue too LOW → profit too LOW. Liabilities too HIGH.',
    eg: 'Remember: Unearned revenue is a LIABILITY, not revenue.',
  },
  {
    id: 'accexp',
    name: 'Accrued expense',
    group: 'Accrual: cash moves LATER',
    first: 'The expense is incurred (staff work, interest builds up) but NOT yet paid.',
    later: 'At period end, record the EXPENSE and a LIABILITY (… payable). Pay the cash next period.',
    original: null,
    adjust: { date: '30 Jun', lines: [{ acc: 'Salary expense (E+)', dr: 900 }, { acc: 'Salary payable (L+)', cr: 900 }], note: '(e) Salaries earned by staff but not yet paid. Interest: (f) $100.' },
    later2: { date: 'Next period', lines: [{ acc: 'Salary payable (L−)', dr: 900 }, { acc: 'Cash (A−)', cr: 900 }], note: 'Pay the cash later.' },
    omit: 'Expenses too LOW → profit too HIGH. Liabilities too LOW.',
    eg: 'An accrued expense ALWAYS creates a liability (slide 14).',
  },
  {
    id: 'accrev',
    name: 'Accrued revenue',
    group: 'Accrual: cash moves LATER',
    first: 'The work is done (revenue earned) but the customer has NOT yet paid or even been billed.',
    later: 'At period end, record the REVENUE and an ASSET (Accounts receivable). Collect the cash next period.',
    original: null,
    adjust: { date: '30 Jun', lines: [{ acc: 'Accounts receivable (A+)', dr: 400 }, { acc: 'Service revenue (R+)', cr: 400 }], note: '(g) Work done in June, not yet billed.' },
    later2: { date: 'Next period', lines: [{ acc: 'Cash (A+)', dr: 400 }, { acc: 'Accounts receivable (A−)', cr: 400 }], note: 'Receive the cash later.' },
    omit: 'Revenue too LOW → profit too LOW. Assets too LOW.',
    eg: 'Smart Touch Learning, adjustment (g).',
  },
]

export function AdjustmentExplorer() {
  const [id, setId] = useState('prepaid')
  const t = TYPES.find((x) => x.id === id)
  return (
    <div className="card my-6 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="target" className="h-4 w-4" /> Interactive: the five adjusting entries
        </div>
        <Source>Week 3, slides 7–17 and Exhibit 4</Source>
      </div>
      <div className="flex flex-wrap gap-2">
        {TYPES.map((x) => (
          <button key={x.id} onClick={() => setId(x.id)} className={id === x.id ? 'btn-primary' : 'btn-ghost border border-slate-200 dark:border-slate-700'}>
            {x.name}
          </button>
        ))}
      </div>
      <div key={id} className="animate-fadeUp mt-4">
        <div className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${t.group.startsWith('Accrual') ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200' : 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200'}`}>{t.group}</div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
            <div className="text-xs font-bold uppercase text-slate-500">What happens first</div>
            {t.first}
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
            <div className="text-xs font-bold uppercase text-slate-500">The adjustment at period end</div>
            {t.later}
          </div>
        </div>
        <div className="prose-lesson !text-sm">
          {t.original && <Journal title="Original entry (during the period)" entries={[t.original]} />}
          <Journal title="Adjusting entry (end of the period)" entries={[t.adjust]} />
          {t.later2 && <Journal title="Subsequent entry (when the cash moves)" entries={[t.later2]} />}
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm dark:border-rose-900 dark:bg-rose-950/40">
          <strong>If you forget this adjustment:</strong> {t.omit}
        </div>
        <p className="mt-2 text-xs text-slate-500">{t.eg}</p>
      </div>
    </div>
  )
}

// ---------- Unadjusted → adjusted trial balance (Smart Touch Learning, 30 June 2021) ----------
export const ROWS = [
  ['Cash', 4800, 0],
  ['Accounts receivable', 2200, 0],
  ['Supplies', 700, 0],
  ['Prepaid rent', 3000, 0],
  ['Furniture', 18000, 0],
  ['Building', 48000, 0],
  ['Accumulated depreciation—furniture', 0, 0],
  ['Accumulated depreciation—building', 0, 0],
  ['Accounts payable', 0, 18200],
  ['Salary payable', 0, 0],
  ['Interest payable', 0, 0],
  ['Unearned service revenue', 0, 600],
  ['Loans payable', 0, 20000],
  ['Sheena Bright, capital', 0, 33200],
  ['Sheena Bright, drawings', 1000, 0],
  ['Service revenue', 0, 7000],
  ['Rent expense', 0, 0],
  ['Salary expense', 900, 0],
  ['Supplies expense', 0, 0],
  ['Depreciation expense—furniture', 0, 0],
  ['Depreciation expense—building', 0, 0],
  ['Interest expense', 0, 0],
  ['Electricity and gas expense', 400, 0],
]

export const ADJ = [
  { k: 'a', label: 'Prepaid rent used, $1,000', dr: 'Rent expense', cr: 'Prepaid rent', amt: 1000 },
  { k: 'b', label: 'Supplies used, $100', dr: 'Supplies expense', cr: 'Supplies', amt: 100 },
  { k: 'c', label: 'Depreciation on furniture, $300', dr: 'Depreciation expense—furniture', cr: 'Accumulated depreciation—furniture', amt: 300 },
  { k: 'd', label: 'Depreciation on building, $200', dr: 'Depreciation expense—building', cr: 'Accumulated depreciation—building', amt: 200 },
  { k: 'e', label: 'Accrued salary, $900', dr: 'Salary expense', cr: 'Salary payable', amt: 900 },
  { k: 'f', label: 'Accrued interest, $100', dr: 'Interest expense', cr: 'Interest payable', amt: 100 },
  { k: 'g', label: 'Accrued service revenue, $400', dr: 'Accounts receivable', cr: 'Service revenue', amt: 400 },
  { k: 'h', label: 'Unearned revenue now earned, $200', dr: 'Unearned service revenue', cr: 'Service revenue', amt: 200 },
]

export function AdjustedTBBuilder() {
  const [on, setOn] = useState(() => Object.fromEntries(ADJ.map((a) => [a.k, false])))
  const active = ADJ.filter((a) => on[a.k])
  const adjDr = (acc) => active.filter((a) => a.dr === acc)
  const adjCr = (acc) => active.filter((a) => a.cr === acc)
  const rows = ROWS.map(([acc, d, c]) => {
    const ad = adjDr(acc).reduce((s, a) => s + a.amt, 0)
    const ac = adjCr(acc).reduce((s, a) => s + a.amt, 0)
    const net = d - c + ad - ac
    return { acc, d, c, ad, ac, adK: adjDr(acc).map((a) => a.k).join(','), acK: adjCr(acc).map((a) => a.k).join(','), net }
  })
  const sum = (f) => rows.reduce((s, r) => s + f(r), 0)
  const rev = -rows.find((r) => r.acc === 'Service revenue').net
  const exp = rows.filter((r) => /expense/.test(r.acc)).reduce((s, r) => s + r.net, 0)
  const all = active.length === ADJ.length
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="calc" className="h-4 w-4" /> Interactive: build the adjusted trial balance
        </div>
        <Source>Week 3, Exhibit 6 (slide 19)</Source>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400">Smart Touch Learning at 30 June 2021. Tick each adjustment and watch the adjusted balances and the profit change.</p>
      <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {ADJ.map((a) => (
          <label key={a.k} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
            <input type="checkbox" checked={on[a.k]} onChange={() => setOn((o) => ({ ...o, [a.k]: !o[a.k] }))} className="h-4 w-4 accent-brand-600" />
            <span className="font-mono font-bold text-slate-400">({a.k})</span> {a.label}
          </label>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <button className="btn-soft" onClick={() => setOn(Object.fromEntries(ADJ.map((a) => [a.k, true])))}>
          Apply all
        </button>
        <button className="btn-ghost" onClick={() => setOn(Object.fromEntries(ADJ.map((a) => [a.k, false])))}>
          Clear
        </button>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-[13px]">
          <thead>
            <tr className="bg-slate-100 dark:bg-slate-800">
              <th className="px-2 py-1 text-left">Account</th>
              <th className="px-2 py-1 text-right" colSpan={2}>
                Unadjusted TB
              </th>
              <th className="px-2 py-1 text-right" colSpan={2}>
                Adjustments
              </th>
              <th className="px-2 py-1 text-right" colSpan={2}>
                Adjusted TB
              </th>
            </tr>
            <tr className="text-[11px] text-slate-500">
              <th />
              <th className="px-2 text-right">Dr</th>
              <th className="px-2 text-right">Cr</th>
              <th className="px-2 text-right">Dr</th>
              <th className="px-2 text-right">Cr</th>
              <th className="px-2 text-right">Dr</th>
              <th className="px-2 text-right">Cr</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {rows.map((r) => (
              <tr key={r.acc} className={`border-t border-slate-100 dark:border-slate-800 ${r.ad || r.ac ? 'bg-amber-50 dark:bg-amber-950/30' : ''}`}>
                <td className="px-2 py-0.5 font-sans">{r.acc}</td>
                <td className="px-2 text-right">{r.d ? money(r.d) : ''}</td>
                <td className="px-2 text-right">{r.c ? money(r.c) : ''}</td>
                <td className="px-2 text-right text-brand-700 dark:text-brand-300">{r.ad ? `(${r.adK}) ${money(r.ad)}` : ''}</td>
                <td className="px-2 text-right text-brand-700 dark:text-brand-300">{r.ac ? `(${r.acK}) ${money(r.ac)}` : ''}</td>
                <td className="px-2 text-right font-semibold">{r.net > 0 ? money(r.net) : ''}</td>
                <td className="px-2 text-right font-semibold">{r.net < 0 ? money(-r.net) : ''}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="font-mono font-bold tabular-nums">
            <tr className="border-t-2 border-slate-400">
              <td className="px-2 font-sans">Total</td>
              <td className="px-2 text-right">{money(sum((r) => r.d))}</td>
              <td className="px-2 text-right">{money(sum((r) => r.c))}</td>
              <td className="px-2 text-right">{money(sum((r) => r.ad))}</td>
              <td className="px-2 text-right">{money(sum((r) => r.ac))}</td>
              <td className="px-2 text-right">{money(sum((r) => Math.max(0, r.net)))}</td>
              <td className="px-2 text-right">{money(sum((r) => Math.max(0, -r.net)))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-xl bg-emerald-50 px-3 py-2 dark:bg-emerald-950/40">
          Revenue: <span className="font-mono font-bold">${money(rev)}</span>
        </div>
        <div className="rounded-xl bg-rose-50 px-3 py-2 dark:bg-rose-950/40">
          Expenses: <span className="font-mono font-bold">${money(exp)}</span>
        </div>
        <div className="rounded-xl bg-brand-50 px-3 py-2 dark:bg-brand-950/40">
          Profit: <span className="font-mono font-bold">${money(rev - exp)}</span>
        </div>
      </div>
      {all && <p className="animate-fadeUp mt-2 text-sm">✔ All eight adjustments applied: adjusted totals $80,900 = $80,900, and profit is $3,700, exactly as in Exhibits 6 and 7.</p>}
      <p className="mt-2 text-xs text-slate-500">
        Note: the long-description text in the slide notes lists unadjusted Accounts receivable as $2,000. The figure that makes all the totals work ($79,000 and $80,900, and $2,600 on the balance sheet) is $2,200, so that is used here.
      </p>
    </div>
  )
}

// ---------- Cash basis vs accrual basis ----------
const EVENTS = [
  { t: 'Did $5,000 of work in June; customer will pay in July.', cash: 0, accrual: 5000 },
  { t: 'Received $2,000 in June for work to be done in August.', cash: 2000, accrual: 0 },
  { t: 'Received $1,500 in June for work done in May.', cash: 1500, accrual: 0 },
  { t: 'Staff worked in June; $1,800 wages paid in July.', cash: 0, accrual: -1800 },
  { t: 'Paid $3,600 in June for 12 months’ insurance (July onwards).', cash: -3600, accrual: 0 },
  { t: 'Paid June rent of $1,000 in June.', cash: -1000, accrual: -1000 },
]

export function CashVsAccrual() {
  const [n, setN] = useState(EVENTS.length)
  const list = EVENTS.slice(0, n)
  const cash = list.reduce((s, e) => s + e.cash, 0)
  const acc = list.reduce((s, e) => s + e.accrual, 0)
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="compare" className="h-4 w-4" /> Interactive: June profit, two ways
        </div>
        <Source extra>Extra example</Source>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-slate-500">
              <th className="py-1">Event</th>
              <th className="py-1 text-right">Cash basis</th>
              <th className="py-1 text-right">Accrual basis</th>
            </tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <tr key={e.t} className="animate-fadeUp border-t border-slate-100 dark:border-slate-800">
                <td className="py-1.5 pr-2">{e.t}</td>
                <td className="py-1.5 text-right font-mono">{e.cash ? money(e.cash) : '—'}</td>
                <td className="py-1.5 text-right font-mono">{e.accrual ? money(e.accrual) : '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-400 font-bold">
              <td className="py-1.5">June “profit”</td>
              <td className="py-1.5 text-right font-mono">${money(cash)}</td>
              <td className="py-1.5 text-right font-mono">${money(acc)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-ghost" disabled={n === 0} onClick={() => setN((x) => x - 1)}>
          Remove last event
        </button>
        <button className="btn-ghost" disabled={n === EVENTS.length} onClick={() => setN((x) => x + 1)}>
          Add next event
        </button>
      </div>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        The cash basis only asks “did cash come in or go out in June?”. The accrual basis asks “was it <em>earned</em> or <em>incurred</em> in June?”. The accrual figure ($2,200) is the true picture of June’s performance; the cash figure (−$1,100) is distorted by the timing of payments.
      </p>
    </div>
  )
}
