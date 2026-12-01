import { useState } from 'react'
import { Icon, Source } from '../ui'
import { Journal, TAccount, money } from '../acc'
import { ADJ, ROWS } from './Topic3Diagrams'

// ---------- 5-step worksheet (Smart Touch Learning, 30 June 2021) ----------
const STEP_TEXT = [
  'Step 1: enter every account and its unadjusted balance in the Trial balance columns, and total them ($79,000 = $79,000).',
  'Step 2: enter the adjusting entries (a)–(h) in the Adjustments columns, and total them ($3,200 = $3,200).',
  'Step 3: work out each adjusted balance (TB ± adjustments) and enter it in the Adjusted trial balance columns ($80,900 = $80,900).',
  'Step 4: draw an imaginary line above the first revenue account. Accounts ABOVE the line (assets, liabilities, equity) go to the Balance sheet columns. Accounts BELOW the line (revenues, expenses) go to the Income statement columns.',
  'Step 5: profit = income statement credits − debits ($7,600 − $3,900 = $3,700). Enter $3,700 as the balancing figure in the Income statement DEBIT column and the Balance sheet CREDIT column. Now every pair of columns balances.',
]

const REV_INDEX = ROWS.findIndex((r) => r[0] === 'Service revenue')

export function WorksheetStepper() {
  const [step, setStep] = useState(1)
  const rows = ROWS.map(([acc, d, c], i) => {
    const ad = ADJ.filter((a) => a.dr === acc).reduce((s, a) => s + a.amt, 0)
    const ac = ADJ.filter((a) => a.cr === acc).reduce((s, a) => s + a.amt, 0)
    const net = d - c + ad - ac
    const isIS = i >= REV_INDEX
    return { acc, d, c, ad, ac, net, isIS }
  })
  const sum = (f) => rows.reduce((s, r) => s + f(r), 0)
  const isDr = sum((r) => (r.isIS && r.net > 0 ? r.net : 0))
  const isCr = sum((r) => (r.isIS && r.net < 0 ? -r.net : 0))
  const bsDr = sum((r) => (!r.isIS && r.net > 0 ? r.net : 0))
  const bsCr = sum((r) => (!r.isIS && r.net < 0 ? -r.net : 0))
  const profit = isCr - isDr
  const v = (x) => (x ? money(x) : '')
  const show = (s) => step >= s
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="play" className="h-4 w-4" /> Interactive: completing the worksheet in 5 steps
        </div>
        <Source>Week 4, slides 9–11 (Exhibits 4-4 to 4-6)</Source>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <button key={s} onClick={() => setStep(s)} className={step === s ? 'btn-primary !px-3' : 'btn-ghost border border-slate-200 !px-3 dark:border-slate-700'}>
            Step {s}
          </button>
        ))}
      </div>
      <p className="animate-fadeUp mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60" key={step}>
        {STEP_TEXT[step - 1]}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[860px] border-collapse text-[12.5px]">
          <thead>
            <tr className="bg-slate-100 text-center dark:bg-slate-800">
              <th className="px-2 py-1 text-left">Account</th>
              <th colSpan={2}>Trial balance</th>
              <th colSpan={2}>Adjustments</th>
              <th colSpan={2}>Adjusted TB</th>
              <th colSpan={2} className="bg-emerald-100 dark:bg-emerald-900/40">Income statement</th>
              <th colSpan={2} className="bg-sky-100 dark:bg-sky-900/40">Balance sheet</th>
            </tr>
            <tr className="text-[10px] text-slate-500">
              <th />
              {Array.from({ length: 5 }).flatMap((_, i) => [
                <th key={`d${i}`} className="px-2 text-right">Dr</th>,
                <th key={`c${i}`} className="px-2 text-right">Cr</th>,
              ])}
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {rows.map((r, i) => (
              <tr key={r.acc} className={`border-t ${i === REV_INDEX && show(4) ? 'border-t-2 border-dashed border-rose-500' : 'border-slate-100 dark:border-slate-800'}`}>
                <td className="whitespace-nowrap px-2 py-0.5 font-sans">{r.acc}</td>
                <td className="px-2 text-right">{v(r.d)}</td>
                <td className="px-2 text-right">{v(r.c)}</td>
                <td className="px-2 text-right text-brand-700 dark:text-brand-300">{show(2) ? v(r.ad) : ''}</td>
                <td className="px-2 text-right text-brand-700 dark:text-brand-300">{show(2) ? v(r.ac) : ''}</td>
                <td className="px-2 text-right">{show(3) && r.net > 0 ? money(r.net) : ''}</td>
                <td className="px-2 text-right">{show(3) && r.net < 0 ? money(-r.net) : ''}</td>
                <td className="bg-emerald-50/60 px-2 text-right dark:bg-emerald-950/20">{show(4) && r.isIS && r.net > 0 ? money(r.net) : ''}</td>
                <td className="bg-emerald-50/60 px-2 text-right dark:bg-emerald-950/20">{show(4) && r.isIS && r.net < 0 ? money(-r.net) : ''}</td>
                <td className="bg-sky-50/60 px-2 text-right dark:bg-sky-950/20">{show(4) && !r.isIS && r.net > 0 ? money(r.net) : ''}</td>
                <td className="bg-sky-50/60 px-2 text-right dark:bg-sky-950/20">{show(4) && !r.isIS && r.net < 0 ? money(-r.net) : ''}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="font-mono font-bold tabular-nums">
            <tr className="border-t-2 border-slate-400">
              <td className="px-2 font-sans">Totals</td>
              <td className="px-2 text-right">{money(sum((r) => r.d))}</td>
              <td className="px-2 text-right">{money(sum((r) => r.c))}</td>
              <td className="px-2 text-right">{show(2) ? money(sum((r) => r.ad)) : ''}</td>
              <td className="px-2 text-right">{show(2) ? money(sum((r) => r.ac)) : ''}</td>
              <td className="px-2 text-right">{show(3) ? money(sum((r) => Math.max(0, r.net))) : ''}</td>
              <td className="px-2 text-right">{show(3) ? money(sum((r) => Math.max(0, -r.net))) : ''}</td>
              <td className="px-2 text-right">{show(4) ? money(isDr) : ''}</td>
              <td className="px-2 text-right">{show(4) ? money(isCr) : ''}</td>
              <td className="px-2 text-right">{show(4) ? money(bsDr) : ''}</td>
              <td className="px-2 text-right">{show(4) ? money(bsCr) : ''}</td>
            </tr>
            {show(5) && (
              <>
                <tr className="animate-fadeUp text-rose-700 dark:text-rose-300">
                  <td className="px-2 font-sans">Profit</td>
                  <td colSpan={6} />
                  <td className="px-2 text-right">{money(profit)}</td>
                  <td />
                  <td />
                  <td className="px-2 text-right">{money(profit)}</td>
                </tr>
                <tr className="animate-fadeUp border-t-2 border-slate-400">
                  <td className="px-2 font-sans">Totals</td>
                  <td colSpan={6} />
                  <td className="px-2 text-right">{money(isDr + profit)}</td>
                  <td className="px-2 text-right">{money(isCr)}</td>
                  <td className="px-2 text-right">{money(bsDr)}</td>
                  <td className="px-2 text-right">{money(bsCr + profit)}</td>
                </tr>
              </>
            )}
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">Why does profit go in the balance sheet CREDIT column? Because profit increases capital, and capital has a credit balance. The balance sheet columns only balance once capital is updated for the profit.</p>
    </div>
  )
}

// ---------- Closing entries step by step ----------
const EXP = [
  ['Rent expense', 1000],
  ['Salary expense', 1800],
  ['Supplies expense', 100],
  ['Depreciation expense—furniture', 300],
  ['Depreciation expense—building', 200],
  ['Interest expense', 100],
  ['Electricity and gas expense', 400],
]
const EXP_TOTAL = EXP.reduce((s, e) => s + e[1], 0)

const CLOSE_STEPS = [
  { title: 'Before closing', text: 'After the financial statements are prepared, the temporary accounts (revenue, expenses, drawings) still hold this year’s amounts. Closing will reset them to zero and move the result into capital.', entry: null },
  {
    title: 'Step 1: close revenue',
    text: 'Debit the revenue account (to make it zero) and credit Income summary.',
    entry: { date: '30 Jun', lines: [{ acc: 'Service revenue', dr: 7600 }, { acc: 'Income summary', cr: 7600 }], note: 'To close revenue.' },
  },
  {
    title: 'Step 2: close expenses',
    text: 'Credit every expense account (to make each zero) and debit Income summary for the total.',
    entry: { date: '30 Jun', lines: [{ acc: 'Income summary', dr: EXP_TOTAL }, ...EXP.map(([a, v]) => ({ acc: a, cr: v }))], note: 'To close expenses.' },
  },
  {
    title: 'Step 3: close Income summary',
    text: 'Income summary now has a credit balance equal to profit ($7,600 − $3,900 = $3,700). Debit it to zero and credit Capital.',
    entry: { date: '30 Jun', lines: [{ acc: 'Income summary', dr: 3700 }, { acc: 'Sheena Bright, capital', cr: 3700 }], note: 'To transfer profit to capital.' },
  },
  {
    title: 'Step 4: close drawings',
    text: 'Credit Drawings to zero and debit Capital. Drawings go straight to capital (NOT through Income summary), because drawings are not an expense.',
    entry: { date: '30 Jun', lines: [{ acc: 'Sheena Bright, capital', dr: 1000 }, { acc: 'Sheena Bright, drawings', cr: 1000 }], note: 'To close drawings.' },
  },
]

export function ClosingStepper() {
  const [s, setS] = useState(0)
  const st = CLOSE_STEPS[s]
  const rev = { dr: s >= 1 ? [['Clos.', 7600]] : [], cr: [['Bal.', 7600]] }
  const exp = { dr: [['Bal.', EXP_TOTAL]], cr: s >= 2 ? [['Clos.', EXP_TOTAL]] : [] }
  const is = { dr: [...(s >= 2 ? [['Exp.', EXP_TOTAL]] : []), ...(s >= 3 ? [['Clos.', 3700]] : [])], cr: s >= 1 ? [['Rev.', 7600]] : [] }
  const drw = { dr: [['Bal.', 1000]], cr: s >= 4 ? [['Clos.', 1000]] : [] }
  const cap = { dr: s >= 4 ? [['Drawings', 1000]] : [], cr: [['Bal.', 33200], ...(s >= 3 ? [['Profit', 3700]] : [])] }
  const bal = (a) => a.dr.reduce((x, y) => x + y[1], 0) - a.cr.reduce((x, y) => x + y[1], 0)
  const B = (a) => ({ side: bal(a) >= 0 ? 'dr' : 'cr', amount: Math.abs(bal(a)) })
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="play" className="h-4 w-4" /> Interactive: the four closing entries
        </div>
        <Source>Week 4, slides 13–16 (Exhibit 9) · Smart Touch figures from Week 3</Source>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CLOSE_STEPS.map((c, i) => (
          <button key={c.title} onClick={() => setS(i)} className={s === i ? 'btn-primary !px-3' : 'btn-ghost border border-slate-200 !px-3 dark:border-slate-700'}>
            {i === 0 ? 'Start' : `Step ${i}`}
          </button>
        ))}
      </div>
      <div key={s} className="animate-fadeUp mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
        <div className="font-semibold">{st.title}</div>
        {st.text}
      </div>
      {st.entry && (
        <div className="prose-lesson !text-sm">
          <Journal title="Closing entry" entries={[st.entry]} />
        </div>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <TAccount title="Service revenue" tone="r" {...rev} bal={B(rev)} />
        <TAccount title="All expenses (7 accounts)" tone="e" {...exp} bal={B(exp)} />
        <TAccount title="Income summary" {...is} bal={B(is)} />
        <TAccount title="Sheena Bright, drawings" tone="o" {...drw} bal={B(drw)} />
        <TAccount title="Sheena Bright, capital" tone="o" {...cap} bal={B(cap)} />
      </div>
      {s === 4 && (
        <p className="animate-fadeUp mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm dark:bg-emerald-950/40">
          Done. Revenue, expenses, drawings and Income summary are all <strong>zero</strong>, ready for next year. Capital is now <strong>$35,900</strong> ($33,200 + $3,700 − $1,000), the same figure as the statement of changes in equity and the balance sheet.
        </p>
      )}
    </div>
  )
}

// ---------- Ratio calculator ----------
export function RatioCalc() {
  const [ca, setCa] = useState('10000')
  const [cl, setCl] = useState('19600')
  const [tl, setTl] = useState('39600')
  const [ta, setTa] = useState('75500')
  const cr = +ca / +cl
  const dr = +tl / +ta
  const F = (label, v, set) => (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">{label}</span>
      <input className="input font-mono" inputMode="decimal" value={v} onChange={(e) => set(e.target.value)} />
    </label>
  )
  return (
    <div className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Current ratio and debt ratio</h3>
        <Source>Week 4, slide 24</Source>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {F('Total current assets', ca, setCa)}
        {F('Total current liabilities', cl, setCl)}
        {F('Total liabilities', tl, setTl)}
        {F('Total assets', ta, setTa)}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800">
          Current ratio = <span className="font-mono font-bold">{Number.isFinite(cr) ? cr.toFixed(2) : '–'}</span>
          <div className="text-xs text-slate-500">{!Number.isFinite(cr) ? '' : cr >= 1.5 ? 'Strong (1.5 or more).' : cr > 1 ? 'OK, but below the 1.5 rule of thumb.' : 'Low and somewhat risky (1.0 or less).'}</div>
        </div>
        <div className="rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800">
          Debt ratio = <span className="font-mono font-bold">{Number.isFinite(dr) ? `${(dr * 100).toFixed(1)}%` : '–'}</span>
          <div className="text-xs text-slate-500">{!Number.isFinite(dr) ? '' : dr < 0.6 ? 'Below 60%: considered safe.' : dr <= 0.8 ? 'Between 60% and 80%: getting riskier.' : 'Above 80%: borders on high risk.'}</div>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">Default figures: Smart Touch Learning’s classified balance sheet at 30 June 2021 (Week 4, Exhibit 12).</p>
    </div>
  )
}
