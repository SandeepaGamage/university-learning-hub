import { useState } from 'react'
import { Icon, Source } from '../ui'
import { money } from '../acc'

// SmartAus Inc, September 2021 (Week 1 lecture, slides 29–38)
const COLS = [
  { k: 'cash', label: 'Cash', side: 'A' },
  { k: 'ar', label: 'Accounts receivable', side: 'A' },
  { k: 'sup', label: 'Supplies', side: 'A' },
  { k: 'eq', label: 'Equipment', side: 'A' },
  { k: 'ap', label: 'Accounts payable', side: 'L' },
  { k: 'cap', label: 'Owner’s capital', side: 'O', sign: 1 },
  { k: 'dr', label: 'Owner’s drawings', side: 'O', sign: -1 },
  { k: 'rev', label: 'Revenue', side: 'O', sign: 1 },
  { k: 'exp', label: 'Expenses', side: 'O', sign: -1 },
]

const TX = [
  { t: 'Dr Lodh invests $15,000 cash in the business.', ch: { cash: 15000, cap: 15000 }, why: 'The business gets cash (asset ↑) and the owner now has a claim on the business (capital ↑). Both sides go up by $15,000.' },
  { t: 'Purchases computer equipment for $7,000 cash.', ch: { cash: -7000, eq: 7000 }, why: 'One asset is swapped for another: cash ↓, equipment ↑. Only the left side changes, so total assets stay the same.' },
  { t: 'Purchases $1,600 of headsets and accessories (supplies) on credit, to be paid in October.', ch: { sup: 1600, ap: 1600 }, why: '“On credit” means the business owes the supplier. Supplies (asset) ↑ and accounts payable (liability) ↑.' },
  { t: 'Receives $1,200 cash for app development services performed.', ch: { cash: 1200, rev: 1200 }, why: 'The business earned revenue and got paid straight away. Cash ↑ and revenue ↑ (which increases owner’s equity).' },
  { t: 'Receives a $250 bill for advertising, to be paid later.', ch: { ap: 250, exp: 250 }, why: 'The advertising has been used, so it is an expense now even though no cash has left yet. Accounts payable ↑ and expenses ↑ (equity ↓).' },
  { t: 'Performs $3,500 of services: $1,500 cash received and $2,000 billed on account.', ch: { cash: 1500, ar: 2000, rev: 3500 }, why: 'All $3,500 is earned now, so revenue ↑ $3,500. The customer paid $1,500 (cash ↑) and owes the other $2,000 (accounts receivable ↑).' },
  { t: 'Pays expenses in cash: rent $600, salaries and wages $900, utilities $200.', ch: { cash: -1700, exp: 1700 }, why: 'Cash ↓ $1,700 and expenses ↑ $1,700 (three separate expense accounts: $600 + $900 + $200).' },
  { t: 'Pays the $250 Daily News advertising bill from transaction 5.', ch: { cash: -250, ap: -250 }, why: 'Paying a debt: cash ↓ and accounts payable ↓. No expense here, because the expense was already recorded in transaction 5.' },
  { t: 'Receives $600 cash from customers billed in transaction 6.', ch: { cash: 600, ar: -600 }, why: 'Collecting money already owed: cash ↑ and accounts receivable ↓. No new revenue, because it was earned in transaction 6.' },
  { t: 'The owner withdraws $1,300 cash for personal use.', ch: { cash: -1300, dr: 1300 }, why: 'Drawings are not an expense. Cash ↓ and drawings ↑, which reduces owner’s equity.' },
]

function totals(n) {
  const t = Object.fromEntries(COLS.map((c) => [c.k, 0]))
  TX.slice(0, n).forEach((x) => Object.entries(x.ch).forEach(([k, v]) => (t[k] += v)))
  return t
}

export function EquationSimulator() {
  const [n, setN] = useState(0)
  const t = totals(n)
  const cur = TX[n - 1]
  const assets = t.cash + t.ar + t.sup + t.eq
  const liab = t.ap
  const equity = t.cap - t.dr + t.rev - t.exp
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="play" className="h-4 w-4" /> Interactive: SmartAus transaction by transaction
        </div>
        <Source>Week 1, slides 29–38</Source>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400">Press “Next transaction” and watch which columns change. After every transaction, the two sides of the equation must still be equal.</p>

      <div className="mt-3 min-h-[92px] rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
        {cur ? (
          <>
            <div className="font-semibold">
              Transaction {n}: {cur.t}
            </div>
            <div className="mt-1 text-slate-600 dark:text-slate-300">{cur.why}</div>
          </>
        ) : (
          <div className="text-slate-500">1 September 2021: SmartAus Inc has not started yet. Everything is zero.</div>
        )}
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-[13px]">
          <thead>
            <tr className="text-center text-[11px] font-bold uppercase tracking-wide">
              <th colSpan={4} className="bg-sky-100 py-1 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200">Assets</th>
              <th className="bg-slate-200 dark:bg-slate-700">=</th>
              <th className="bg-amber-100 py-1 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">Liabilities</th>
              <th className="bg-slate-200 dark:bg-slate-700">+</th>
              <th colSpan={4} className="bg-violet-100 py-1 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200">Owner’s equity</th>
            </tr>
            <tr>
              {COLS.map((c, i) => (
                <Th key={c.k} c={c} gap={i === 4 || i === 5} />
              ))}
            </tr>
          </thead>
          <tbody>
            {cur && (
              <tr>
                {COLS.map((c, i) => (
                  <Cell key={c.k} gap={i === 4 || i === 5} hl={cur.ch[c.k] != null}>
                    {cur.ch[c.k] != null ? `${cur.ch[c.k] > 0 ? '+' : '−'}${money(Math.abs(cur.ch[c.k]))}` : ''}
                  </Cell>
                ))}
              </tr>
            )}
            <tr className="font-bold">
              {COLS.map((c, i) => (
                <Cell key={c.k} gap={i === 4 || i === 5} total>
                  {money(t[c.k], { dollar: true })}
                </Cell>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <Box label="Total assets" v={assets} tone="sky" />
        <Box label="Liabilities + owner’s equity" v={liab + equity} tone="violet" sub={`${money(liab, { dollar: true })} + ${money(equity, { dollar: true })}`} />
        <div className={`flex items-center gap-2 rounded-xl px-3 py-2 font-semibold ${assets === liab + equity ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-rose-50 text-rose-700'}`}>
          <Icon name="check" className="h-5 w-5" /> Balanced: {money(assets, { dollar: true })} = {money(liab + equity, { dollar: true })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" disabled={n >= TX.length} onClick={() => setN((x) => x + 1)}>
          Next transaction
        </button>
        <button className="btn-ghost" disabled={n === 0} onClick={() => setN((x) => x - 1)}>
          Back
        </button>
        <button className="btn-ghost" onClick={() => setN(TX.length)}>
          Jump to the end
        </button>
        <button className="btn-ghost" onClick={() => setN(0)}>
          Reset
        </button>
      </div>
      {n === TX.length && (
        <p className="animate-fadeUp mt-3 rounded-lg bg-brand-50 px-3 py-2 text-sm dark:bg-brand-950/40">
          Final position (slide 38): total assets <strong>$18,050</strong> = liabilities $1,600 + owner’s equity $16,450 ($15,000 − $1,300 + $4,700 − $1,950). Profit for September = revenue $4,700 − expenses $1,950 = <strong>$2,750</strong>.
        </p>
      )}
    </div>
  )
}

function Th({ c, gap }) {
  return (
    <>
      {gap && <th className="w-4" />}
      <th className="border-b border-slate-200 px-2 py-1 text-right font-semibold dark:border-slate-700">
        {c.sign === -1 ? '− ' : ''}
        {c.label}
      </th>
    </>
  )
}

function Cell({ children, gap, hl, total }) {
  return (
    <>
      {gap && <td />}
      <td className={`px-2 py-1 text-right font-mono tabular-nums ${hl ? 'animate-fadeUp rounded bg-amber-100 font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100' : ''} ${total ? 'border-t border-slate-300 dark:border-slate-600' : ''}`}>
        {children}
      </td>
    </>
  )
}

function Box({ label, v, sub, tone }) {
  const c = tone === 'sky' ? 'bg-sky-50 dark:bg-sky-950/40' : 'bg-violet-50 dark:bg-violet-950/40'
  return (
    <div className={`rounded-xl px-3 py-2 ${c}`}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="font-mono text-lg font-bold">{money(v, { dollar: true })}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  )
}

// ALORE sorting drill (extra practice built for this site)
const ITEMS = [
  ['Cash at bank', 'A', 'Something the business owns and controls.'],
  ['Accounts payable', 'L', 'Money the business owes suppliers.'],
  ['Service revenue', 'R', 'Earned by doing work for customers.'],
  ['Rent expense', 'E', 'Cost used up to earn revenue.'],
  ['Owner’s capital', 'O', 'The owner’s investment / claim on the business.'],
  ['Equipment', 'A', 'A resource that gives future benefits.'],
  ['Owner’s drawings', 'O', 'Part of owner’s equity (it reduces it). Not an expense!'],
  ['Accounts receivable', 'A', 'Customers owe the business: a right to receive cash.'],
  ['Salaries and wages expense', 'E', 'A cost of running the business this period.'],
  ['Notes payable (bank loan)', 'L', 'A debt owed to the bank.'],
  ['Supplies', 'A', 'Bought to be used in the future, so an asset until used.'],
  ['Unearned revenue', 'L', 'Cash received before the work is done: the business owes the customer the service.'],
  ['Prepaid insurance', 'A', 'Paid in advance; the future cover is a benefit still to come.'],
  ['Utilities expense', 'E', 'Electricity, gas, water used this period.'],
  ['Interest revenue', 'R', 'Income earned on money lent or deposited.'],
  ['Land', 'A', 'A long-lived resource controlled by the business.'],
]

const CAT = { A: 'Asset', L: 'Liability', O: 'Owner’s equity', R: 'Revenue', E: 'Expense' }

export function AloreSorter() {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [score, setScore] = useState(0)
  const done = i >= ITEMS.length
  const [name, ans, hint] = ITEMS[Math.min(i, ITEMS.length - 1)]
  const choose = (k) => {
    if (pick) return
    setPick(k)
    if (k === ans) setScore((s) => s + 1)
  }
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="target" className="h-4 w-4" /> Drill: which ALORE category?
        </div>
        <Source extra>Extra practice</Source>
      </div>
      {done ? (
        <div className="text-center">
          <p className="text-lg font-bold">
            You scored {score} / {ITEMS.length}
          </p>
          <button
            className="btn-soft mt-2"
            onClick={() => {
              setI(0)
              setPick(null)
              setScore(0)
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="text-xs text-slate-500">
            Item {i + 1} of {ITEMS.length} · score {score}
          </div>
          <div className="my-3 text-center text-xl font-bold">{name}</div>
          <div className="flex flex-wrap justify-center gap-2">
            {Object.entries(CAT).map(([k, label]) => {
              let cls = 'btn-ghost border border-slate-200 dark:border-slate-700'
              if (pick && k === ans) cls = 'btn bg-emerald-600 text-white'
              else if (pick === k) cls = 'btn bg-rose-600 text-white'
              return (
                <button key={k} className={cls} onClick={() => choose(k)}>
                  <span className="font-mono font-bold">{k}</span> {label}
                </button>
              )
            })}
          </div>
          {pick && (
            <div className="animate-fadeUp mt-3 text-center text-sm">
              <span className={pick === ans ? 'font-semibold text-emerald-600' : 'font-semibold text-rose-600'}>{pick === ans ? 'Correct. ' : `It’s ${CAT[ans]}. `}</span>
              {hint}
              <div>
                <button
                  className="btn-primary mt-2"
                  onClick={() => {
                    setI((x) => x + 1)
                    setPick(null)
                  }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** Solve for the missing element of A = L + OE. */
export function EquationSolver() {
  const [a, setA] = useState('27000')
  const [l, setL] = useState('18500')
  const [o, setO] = useState('')
  const vals = { a: a === '' ? null : +a, l: l === '' ? null : +l, o: o === '' ? null : +o }
  const blanks = Object.values(vals).filter((v) => v === null).length
  let msg = 'Leave exactly one box empty and it will be calculated.'
  if (blanks === 1) {
    if (vals.a === null) msg = `Assets = ${money(vals.l)} + ${money(vals.o)} = $${money(vals.l + vals.o)}`
    if (vals.l === null) msg = `Liabilities = ${money(vals.a)} − ${money(vals.o)} = $${money(vals.a - vals.o)}`
    if (vals.o === null) msg = `Owner’s equity = ${money(vals.a)} − ${money(vals.l)} = $${money(vals.a - vals.l)}`
  }
  const F = ({ label, v, set }) => (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">{label}</span>
      <input className="input font-mono" inputMode="decimal" value={v} onChange={(e) => set(e.target.value.replace(/[^0-9.-]/g, ''))} />
    </label>
  )
  return (
    <div className="card p-5">
      <h3 className="mb-3 font-bold">Accounting equation solver</h3>
      <div className="grid grid-cols-3 gap-2">
        {F({ label: 'Assets', v: a, set: setA })}
        {F({ label: 'Liabilities', v: l, set: setL })}
        {F({ label: 'Owner’s equity', v: o, set: setO })}
      </div>
      <div className="mt-3 rounded-lg bg-slate-100 px-3 py-2 font-mono text-sm dark:bg-slate-800">{msg}</div>
    </div>
  )
}
