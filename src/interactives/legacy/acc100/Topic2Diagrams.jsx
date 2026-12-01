import { useState } from 'react'
import { Icon, Source } from '../ui'
import { Journal, TAccount, money } from '../acc'

// ---------- Debit / credit rule finder + drill ----------
const TYPES = [
  { k: 'A', name: 'Asset', inc: 'dr', eg: 'Cash, Accounts receivable, Supplies, Equipment, Land' },
  { k: 'L', name: 'Liability', inc: 'cr', eg: 'Accounts payable, Loans payable, Salary payable, Unearned revenue' },
  { k: 'C', name: 'Owner’s capital', inc: 'cr', eg: 'Sheena Bright, capital' },
  { k: 'D', name: 'Owner’s drawings', inc: 'dr', eg: 'Sheena Bright, drawings' },
  { k: 'R', name: 'Revenue', inc: 'cr', eg: 'Service revenue, Sales revenue, Interest revenue' },
  { k: 'E', name: 'Expense', inc: 'dr', eg: 'Rent expense, Salary expense, Electricity and gas expense' },
]

const REASON = {
  A: 'Assets sit on the LEFT of A = L + OE, so they increase on the left (debit) side.',
  L: 'Liabilities sit on the RIGHT of the equation, so they increase on the right (credit) side.',
  C: 'Capital is owner’s equity, on the RIGHT of the equation, so it increases with a credit.',
  D: 'Drawings REDUCE owner’s equity, so they work the opposite way to capital: they increase with a debit.',
  R: 'Revenue INCREASES owner’s equity, so it behaves like capital: it increases with a credit.',
  E: 'Expenses REDUCE owner’s equity, so they behave the opposite way to capital: they increase with a debit.',
}

export function DebitCreditFinder() {
  const [t, setT] = useState('A')
  const [dir, setDir] = useState('inc')
  const type = TYPES.find((x) => x.k === t)
  const side = dir === 'inc' ? type.inc : type.inc === 'dr' ? 'cr' : 'dr'
  return (
    <div className="card my-6 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="target" className="h-4 w-4" /> Interactive: debit or credit?
        </div>
        <Source>Week 2, slides 23–39</Source>
      </div>
      <div className="flex flex-wrap gap-2">
        {TYPES.map((x) => (
          <button key={x.k} onClick={() => setT(x.k)} className={t === x.k ? 'btn-primary' : 'btn-ghost border border-slate-200 dark:border-slate-700'}>
            {x.name}
          </button>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <button onClick={() => setDir('inc')} className={dir === 'inc' ? 'btn-soft ring-2 ring-brand-400' : 'btn-ghost'}>
          Increase (+)
        </button>
        <button onClick={() => setDir('dec')} className={dir === 'dec' ? 'btn-soft ring-2 ring-brand-400' : 'btn-ghost'}>
          Decrease (−)
        </button>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[220px_1fr]">
        <div className="rounded-xl border border-slate-200 p-3 text-center dark:border-slate-800">
          <div className="border-b-2 border-slate-500 pb-1 font-bold">{type.name}</div>
          <div className="grid grid-cols-2">
            <div className={`border-r-2 border-slate-500 py-4 ${side === 'dr' ? 'rounded-bl-lg bg-brand-100 font-bold text-brand-800 dark:bg-brand-900/60 dark:text-brand-100' : 'text-slate-400'}`}>
              Debit
              <div className="text-xs">(left)</div>
            </div>
            <div className={`py-4 ${side === 'cr' ? 'rounded-br-lg bg-brand-100 font-bold text-brand-800 dark:bg-brand-900/60 dark:text-brand-100' : 'text-slate-400'}`}>
              Credit
              <div className="text-xs">(right)</div>
            </div>
          </div>
        </div>
        <div className="text-sm">
          <p className="text-base font-semibold">
            To {dir === 'inc' ? 'increase' : 'decrease'} a{type.name.startsWith('A') || type.name.startsWith('E') || type.name.startsWith('O') ? 'n' : ''} {type.name.toLowerCase()} account, you <span className="text-brand-700 dark:text-brand-300">{side === 'dr' ? 'DEBIT' : 'CREDIT'}</span> it.
          </p>
          <p className="mt-1 text-slate-600 dark:text-slate-400">{REASON[t]}</p>
          <p className="mt-1 text-slate-600 dark:text-slate-400">
            Normal balance: <strong>{type.inc === 'dr' ? 'debit' : 'credit'}</strong> (the side where it increases).
          </p>
          <p className="mt-1 text-xs text-slate-500">Examples: {type.eg}</p>
        </div>
      </div>
    </div>
  )
}

// ---------- Journal → ledger → trial balance (Smart Touch Learning, May) ----------
const STL = [
  { d: '(1)', t: 'Sheena Bright invests $30,000 cash to start the business.', lines: [['Cash', 30000, 0], ['Sheena Bright, capital', 0, 30000]] },
  { d: '(2)', t: 'Buys land for $20,000 cash.', lines: [['Land', 20000, 0], ['Cash', 0, 20000]] },
  { d: '(3)', t: 'Buys office supplies on credit, $500.', lines: [['Office supplies', 500, 0], ['Accounts payable', 0, 500]] },
  { d: '(4)', t: 'Earns service revenue and receives $5,500 cash.', lines: [['Cash', 5500, 0], ['Service revenue', 0, 5500]] },
  { d: '(5)', t: 'Earns $3,000 of service revenue on credit.', lines: [['Accounts receivable', 3000, 0], ['Service revenue', 0, 3000]] },
  {
    d: '(6)',
    t: 'Pays cash expenses: computer lease $600, office rent $1,100, salaries $1,200, electricity and gas $400.',
    lines: [['Lease expense, computer', 600, 0], ['Rent expense, office', 1100, 0], ['Salary expense', 1200, 0], ['Electricity and gas expense', 400, 0], ['Cash', 0, 3300]],
  },
  { d: '(7)', t: 'Pays $300 of the amount owed for office supplies.', lines: [['Accounts payable', 300, 0], ['Cash', 0, 300]] },
  { d: '(8)', t: 'Collects $1,000 from a customer on account.', lines: [['Cash', 1000, 0], ['Accounts receivable', 0, 1000]] },
  { d: '(9)', t: 'Sells part of the land for $9,000 cash (its cost).', lines: [['Cash', 9000, 0], ['Land', 0, 9000]] },
  { d: '(10)', t: 'Sheena withdraws $2,000 cash for personal use.', lines: [['Sheena Bright, drawings', 2000, 0], ['Cash', 0, 2000]] },
]

const ACCS = [
  ['Cash', 'a', 'dr'],
  ['Accounts receivable', 'a', 'dr'],
  ['Office supplies', 'a', 'dr'],
  ['Land', 'a', 'dr'],
  ['Accounts payable', 'l', 'cr'],
  ['Sheena Bright, capital', 'o', 'cr'],
  ['Sheena Bright, drawings', 'o', 'dr'],
  ['Service revenue', 'r', 'cr'],
  ['Lease expense, computer', 'e', 'dr'],
  ['Rent expense, office', 'e', 'dr'],
  ['Salary expense', 'e', 'dr'],
  ['Electricity and gas expense', 'e', 'dr'],
]

export function JournalToLedger() {
  const [n, setN] = useState(0)
  const [showTB, setShowTB] = useState(false)
  const posted = STL.slice(0, n)
  const ledger = Object.fromEntries(ACCS.map(([a]) => [a, { dr: [], cr: [] }]))
  posted.forEach((tx, i) =>
    tx.lines.forEach(([a, dr, cr]) => {
      if (dr) ledger[a].dr.push([`(${i + 1})`, dr])
      if (cr) ledger[a].cr.push([`(${i + 1})`, cr])
    }),
  )
  const bal = (a) => ledger[a].dr.reduce((s, x) => s + x[1], 0) - ledger[a].cr.reduce((s, x) => s + x[1], 0)
  const cur = STL[n - 1]
  const touched = cur ? cur.lines.map((l) => l[0]) : []
  const used = ACCS.filter(([a]) => ledger[a].dr.length || ledger[a].cr.length)
  const tbDr = used.reduce((s, [a]) => s + Math.max(0, bal(a)), 0)
  const tbCr = used.reduce((s, [a]) => s + Math.max(0, -bal(a)), 0)

  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="play" className="h-4 w-4" /> Interactive: journal → ledger → trial balance
        </div>
        <Source>Week 1 slides 40–42 · Week 2 Exhibits 10–11</Source>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Smart Touch Learning, May 2021 (the lecture numbers the transactions 1–10 rather than giving each a date). Each step journalises one transaction, then posts (copies) it into the T-accounts. The highlighted accounts are the ones that just changed.
      </p>

      <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
        {cur ? (
          <>
            <div className="mb-1 font-semibold">
              Transaction {n}: {cur.t}
            </div>
            <div className="prose-lesson !text-sm">
              <Journal title="Step 1: journalise" entries={[{ date: cur.d, lines: cur.lines.map(([a, dr, cr]) => (dr ? { acc: a, dr } : { acc: a, cr })) }]} />
            </div>
            <div className="text-xs text-slate-500">Step 2: post each debit to the debit side and each credit to the credit side of the same account in the ledger below.</div>
          </>
        ) : (
          <div className="text-slate-500">No transactions yet. Press “Next transaction”.</div>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {used.map(([a, tone]) => {
          const b = bal(a)
          return (
            <div key={a} className={touched.includes(a) ? 'animate-fadeUp rounded-xl ring-2 ring-amber-400' : ''}>
              <TAccount title={a} tone={tone} dr={ledger[a].dr} cr={ledger[a].cr} bal={{ side: b >= 0 ? 'dr' : 'cr', amount: Math.abs(b) }} />
            </div>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" disabled={n >= STL.length} onClick={() => setN((x) => x + 1)}>
          Next transaction
        </button>
        <button className="btn-ghost" disabled={n === 0} onClick={() => setN((x) => x - 1)}>
          Back
        </button>
        <button className="btn-ghost" onClick={() => setN(STL.length)}>
          Post everything
        </button>
        <button className="btn-soft" onClick={() => setShowTB((s) => !s)}>
          {showTB ? 'Hide' : 'Show'} trial balance
        </button>
      </div>

      {showTB && (
        <div className="prose-lesson animate-fadeUp mt-4">
          <div className="tbl-wrap">
            <table className="min-w-[380px]">
              <caption className="mb-1 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Smart Touch Learning · Trial balance{n === STL.length ? ' as at 31 May 2021' : ` (after ${n} transaction${n === 1 ? '' : 's'})`}
              </caption>
              <thead>
                <tr>
                  <th>Account</th>
                  <th className="num">Debit $</th>
                  <th className="num">Credit $</th>
                </tr>
              </thead>
              <tbody>
                {used.map(([a]) => {
                  const b = bal(a)
                  return (
                    <tr key={a}>
                      <td>{a}</td>
                      <td className="num">{b > 0 ? money(b) : ''}</td>
                      <td className="num">{b < 0 ? money(-b) : ''}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="font-bold">
                  <td>Total</td>
                  <td className="num">{money(tbDr)}</td>
                  <td className="num">{money(tbCr)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-sm">
            {tbDr === tbCr ? '✔ Total debits equal total credits.' : 'Not balanced!'} {n === STL.length && 'This matches Exhibit 11 in your Week 2 slides: $38,700 = $38,700.'}
          </p>
        </div>
      )}
    </div>
  )
}

// ---------- Trial balance error detective ----------
export function ErrorFinder() {
  const [dr, setDr] = useState('38900')
  const [cr, setCr] = useState('38700')
  const diff = Math.abs(+dr - +cr)
  const half = diff / 2
  const nine = diff / 9
  return (
    <div className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Trial balance error detective</h3>
        <Source>Week 2, slides 50–51</Source>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">Total debits</span>
          <input className="input font-mono" inputMode="decimal" value={dr} onChange={(e) => setDr(e.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">Total credits</span>
          <input className="input font-mono" inputMode="decimal" value={cr} onChange={(e) => setCr(e.target.value)} />
        </label>
      </div>
      {Number.isFinite(diff) && (
        <ul className="mt-3 space-y-1.5 text-sm">
          <li>
            <strong>Difference:</strong> <span className="font-mono">${money(diff)}</span>
            {diff === 0 && ' – the trial balance balances (but that still does not prove there are no errors!).'}
          </li>
          {diff > 0 && (
            <>
              <li>
                <strong>Step 1:</strong> look for an account worth <span className="font-mono">${money(diff)}</span> that is missing from the trial balance.
              </li>
              <li>
                <strong>Step 2 (÷ 2):</strong> <span className="font-mono">${money(half)}</span>. Look for a <span className="font-mono">${money(half)}</span> debit that was put in the credit column (or the other way round).
              </li>
              <li>
                <strong>Step 3 (÷ 9):</strong>{' '}
                {Number.isInteger(nine) ? (
                  <>
                    <span className="font-mono">${money(nine)}</span> → divisible by 9, so it could be a <em>slide</em> error (e.g. 30 written as 300) or a <em>transposition</em> (e.g. 56 written as 65).
                  </>
                ) : (
                  'not divisible by 9, so a slide or transposition error is unlikely.'
                )}
              </li>
            </>
          )}
        </ul>
      )}
    </div>
  )
}
