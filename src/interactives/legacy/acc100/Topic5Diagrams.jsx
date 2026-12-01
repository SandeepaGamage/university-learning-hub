import { useState } from 'react'
import { Icon, Source } from '../ui'
import { Journal, money } from '../acc'

const r2 = (v) => Math.round(v * 100) / 100

function Field({ label, value, onChange, suffix }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">{label}</span>
      <div className="flex items-center gap-1">
        <input className="input font-mono" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
        {suffix && <span className="text-slate-500">{suffix}</span>}
      </div>
    </label>
  )
}

// ---------- GST calculator ----------
export function GSTCalc() {
  const [amt, setAmt] = useState('770')
  const [incl, setIncl] = useState(true)
  const a = +amt
  const net = incl ? a / 1.1 : a
  const gst = incl ? a / 11 : a * 0.1
  const total = net + gst
  return (
    <div className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">GST calculator (10%, Australia)</h3>
        <Source>Week 5, slides 6–10</Source>
      </div>
      <Field label="Amount" value={amt} onChange={setAmt} />
      <div className="mt-2 flex gap-2">
        <button className={incl ? 'btn-soft ring-2 ring-brand-400' : 'btn-ghost'} onClick={() => setIncl(true)}>
          It INCLUDES GST
        </button>
        <button className={!incl ? 'btn-soft ring-2 ring-brand-400' : 'btn-ghost'} onClick={() => setIncl(false)}>
          It EXCLUDES GST
        </button>
      </div>
      {Number.isFinite(a) && (
        <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
            <div className="text-xs text-slate-500">Net (ex GST)</div>
            <div className="font-mono font-bold">${money(r2(net), { dp: 2 })}</div>
            <div className="text-[11px] text-slate-500">{incl ? 'amount ÷ 1.1' : 'given'}</div>
          </div>
          <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
            <div className="text-xs text-slate-500">GST</div>
            <div className="font-mono font-bold">${money(r2(gst), { dp: 2 })}</div>
            <div className="text-[11px] text-slate-500">{incl ? 'amount ÷ 11' : 'amount × 10%'}</div>
          </div>
          <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
            <div className="text-xs text-slate-500">Total (incl GST)</div>
            <div className="font-mono font-bold">${money(r2(total), { dp: 2 })}</div>
            <div className="text-[11px] text-slate-500">net + GST</div>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------- Settlement discount: buyer and seller entries ----------
export function DiscountCalc() {
  const [total, setTotal] = useState('770')
  const [pct, setPct] = useState('3')
  const [view, setView] = useState('buyer')
  const t = +total
  const disc = (t * +pct) / 100
  const cash = t - disc
  const discNet = disc / 1.1
  const discGst = disc / 11
  const ok = Number.isFinite(t) && Number.isFinite(disc)
  const buyer = { date: 'Paid', lines: [{ acc: 'Accounts payable (L−)', dr: r2(t) }, { acc: 'Cash (A−)', cr: r2(cash) }, { acc: 'Inventory (A−)', cr: r2(discNet) }, { acc: 'GST clearing', cr: r2(discGst) }], note: 'Paid within the discount period (perpetual system).' }
  const seller = { date: 'Received', lines: [{ acc: 'Cash (A+)', dr: r2(cash) }, { acc: 'Sales discounts (CR+)', dr: r2(discNet) }, { acc: 'GST clearing', dr: r2(discGst) }, { acc: 'Accounts receivable (A−)', cr: r2(t) }], note: 'Collected within the discount period.' }
  return (
    <div className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Settlement discount calculator</h3>
        <Source>Week 5, slides 11 and 24</Source>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Amount owing (incl GST)" value={total} onChange={setTotal} />
        <Field label="Discount %" value={pct} onChange={setPct} suffix="%" />
      </div>
      <div className="mt-2 flex gap-2">
        <button className={view === 'buyer' ? 'btn-soft ring-2 ring-brand-400' : 'btn-ghost'} onClick={() => setView('buyer')}>
          Buyer’s entry
        </button>
        <button className={view === 'seller' ? 'btn-soft ring-2 ring-brand-400' : 'btn-ghost'} onClick={() => setView('seller')}>
          Seller’s entry
        </button>
      </div>
      {ok && (
        <>
          <p className="mt-3 text-sm">
            Discount = ${money(r2(t), { dp: 2 })} × {pct}% = <strong>${money(r2(disc), { dp: 2 })}</strong>, split into ${money(r2(discNet), { dp: 2 })} (× 10/11) and GST ${money(r2(discGst), { dp: 2 })} (× 1/11). Cash = <strong>${money(r2(cash), { dp: 2 })}</strong>.
          </p>
          <div className="prose-lesson !text-sm">
            <Journal title={view === 'buyer' ? 'Buyer (purchase discount reduces Inventory)' : 'Seller (Sales discounts is a contra-revenue account)'} entries={[view === 'buyer' ? buyer : seller]} />
          </div>
        </>
      )}
    </div>
  )
}

// ---------- Perpetual inventory record (Fridge Town) ----------
const CARD = [
  { d: '1/1', ex: 'Beginning balance', bal: [4, 650, 2600] },
  { d: '15/1', ex: 'Purchases', p: [10, 650, 6500], bal: [14, 650, 9100], why: '10 more fridges arrive at $650 each. Units on hand 4 + 10 = 14.' },
  { d: '21/1', ex: 'Sales', s: [3, 650, 1950], bal: [11, 650, 7150], why: '3 fridges sold. Their COST ($1,950) becomes cost of sales. 14 − 3 = 11 left.' },
  { d: '23/1', ex: 'Purchases returns', p: [-1, 650, -650], bal: [10, 650, 6500], why: 'One fridge sent back to the supplier, so it leaves our inventory.' },
  { d: '24/1', ex: 'Sales returns', s: [-1, 650, -650], bal: [11, 650, 7150], why: 'A customer returns one fridge; it goes back into inventory at cost.' },
]

export function InventoryCard() {
  const [n, setN] = useState(1)
  const rows = CARD.slice(0, n)
  const cur = CARD[n - 1]
  const c = (x) => (x == null ? '' : x < 0 ? `(${money(-x)})` : money(x))
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="play" className="h-4 w-4" /> Interactive: a perpetual inventory record
        </div>
        <Source>Week 5, slide 16 (Fridge Town, item C350)</Source>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400">In a perpetual system the record is updated after every purchase and sale, so the business always knows how many units it has and what they cost.</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-[13px]">
          <thead>
            <tr className="bg-slate-100 text-center dark:bg-slate-800">
              <th rowSpan={2} className="px-2 text-left">Date</th>
              <th rowSpan={2} className="px-2 text-left">Explanation</th>
              <th colSpan={3}>Purchases</th>
              <th colSpan={3}>Sales (at cost)</th>
              <th colSpan={3}>Balance</th>
            </tr>
            <tr className="text-[10px] text-slate-500">
              {['Units', 'Unit cost', 'Total', 'Units', 'Unit cost', 'Total', 'Units', 'Unit cost', 'Total'].map((h, i) => (
                <th key={i} className="px-2 text-right">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {rows.map((r, i) => (
              <tr key={r.d} className={`border-t border-slate-100 dark:border-slate-800 ${i === n - 1 ? 'animate-fadeUp bg-amber-50 dark:bg-amber-950/30' : ''}`}>
                <td className="px-2 font-sans">{r.d}</td>
                <td className="px-2 font-sans">{r.ex}</td>
                {[0, 1, 2].map((k) => (
                  <td key={`p${k}`} className="px-2 text-right">
                    {r.p ? c(r.p[k]) : ''}
                  </td>
                ))}
                {[0, 1, 2].map((k) => (
                  <td key={`s${k}`} className="px-2 text-right">
                    {r.s ? c(r.s[k]) : ''}
                  </td>
                ))}
                {[0, 1, 2].map((k) => (
                  <td key={`b${k}`} className="px-2 text-right font-bold">
                    {c(r.bal[k])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cur?.why && <p className="mt-2 text-sm">{cur.why}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-primary" disabled={n >= CARD.length} onClick={() => setN((x) => x + 1)}>
          Next line
        </button>
        <button className="btn-ghost" disabled={n <= 1} onClick={() => setN((x) => x - 1)}>
          Back
        </button>
      </div>
    </div>
  )
}

// ---------- Cash flow classifier (Healy Ltd) ----------
const HEALY = [
  ['Receipts from customers', 3042, 'O'],
  ['Dividends paid', -99, 'F'],
  ['Payments for property, plant and equipment', -50, 'I'],
  ['Acquisition of a business', -3, 'I'],
  ['Other operating income', 6, 'O'],
  ['Payments to suppliers and employees', -2785, 'O'],
  ['Tax paid', -49, 'O'],
  ['Interest paid', -22, 'O'],
  ['Other financing cash flows', 4, 'F'],
  ['Other investing cash flows', -18, 'I'],
]
const NAMES = { O: 'Operating', I: 'Investing', F: 'Financing' }

export function CashFlowSorter() {
  const [ans, setAns] = useState({})
  const [checked, setChecked] = useState(false)
  const allDone = Object.keys(ans).length === HEALY.length
  const score = HEALY.filter(([n, , k]) => ans[n] === k).length
  const sub = (k) => HEALY.filter((h) => h[2] === k).reduce((s, h) => s + h[1], 0)
  const net = sub('O') + sub('I') + sub('F')
  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-700 dark:text-brand-300">
          <Icon name="target" className="h-4 w-4" /> Activity: classify Healy Ltd’s cash flows
        </div>
        <Source>Week 5, slides 40–42</Source>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400">Choose Operating, Investing or Financing for each item ($ millions; brackets = cash out). Then check your answers and see the finished statement. Cash at the beginning was $100m.</p>
      <div className="mt-3 space-y-1.5">
        {HEALY.map(([n, v, k]) => (
          <div key={n} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-800">
            <span className="min-w-0 flex-1">{n}</span>
            <span className="w-16 text-right font-mono">{money(v)}</span>
            <div className="flex gap-1">
              {['O', 'I', 'F'].map((c) => {
                let cls = 'border border-slate-200 dark:border-slate-700'
                if (ans[n] === c) cls = 'bg-brand-600 text-white'
                if (checked && c === k) cls = 'bg-emerald-600 text-white'
                if (checked && ans[n] === c && c !== k) cls = 'bg-rose-600 text-white'
                return (
                  <button key={c} disabled={checked} onClick={() => setAns((a) => ({ ...a, [n]: c }))} className={`rounded-md px-2 py-0.5 text-xs font-semibold ${cls}`} title={NAMES[c]}>
                    {NAMES[c]}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn-primary" disabled={!allDone || checked} onClick={() => setChecked(true)}>
          Check answers
        </button>
        <button
          className="btn-ghost"
          onClick={() => {
            setAns({})
            setChecked(false)
          }}
        >
          Reset
        </button>
        <button className="btn-ghost" onClick={() => setChecked(true)}>
          Just show me
        </button>
      </div>
      {checked && (
        <div className="animate-fadeUp mt-4">
          {allDone && (
            <p className="mb-2 font-semibold">
              You got {score} / {HEALY.length}.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-sm">
              <tbody className="[&_td]:py-0.5">
                {['O', 'I', 'F'].map((k) => (
                  <FragmentRows key={k} k={k} />
                ))}
                <tr className="border-t-2 border-slate-400 font-bold">
                  <td>Net increase in cash</td>
                  <td className="text-right font-mono">{money(net)}</td>
                </tr>
                <tr>
                  <td>Cash at beginning</td>
                  <td className="text-right font-mono">100</td>
                </tr>
                <tr className="font-bold">
                  <td>Cash at end</td>
                  <td className="text-right font-mono">{money(100 + net)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Classification used: interest paid and tax paid as operating (a common Australian choice, and where the slide template puts them); dividends paid as financing (also matches the template). Answers worked out for this site; the slides give the template but not the totals.
          </p>
        </div>
      )}
    </div>
  )
  function FragmentRows({ k }) {
    const items = HEALY.filter((h) => h[2] === k)
    return (
      <>
        <tr>
          <td colSpan={2} className="pt-2 font-bold">
            {NAMES[k]} activities
          </td>
        </tr>
        {items.map(([n, v]) => (
          <tr key={n}>
            <td className="pl-4">{n}</td>
            <td className="text-right font-mono">{money(v)}</td>
          </tr>
        ))}
        <tr className="font-semibold">
          <td className="pl-4">Net cash from {NAMES[k].toLowerCase()} activities</td>
          <td className="border-t border-slate-300 text-right font-mono">{money(sub(k))}</td>
        </tr>
      </>
    )
  }
}

// ---------- Retail ratios ----------
export function RetailRatios() {
  const [ns, setNs] = useState('165900')
  const [gp, setGp] = useState('75100')
  const [cos, setCos] = useState('90800')
  const [open, setOpen] = useState('35000')
  const [close, setClose] = useState('40200')
  const gpp = +gp / +ns
  const avg = (+open + +close) / 2
  const turn = +cos / avg
  const days = 365 / turn
  return (
    <div className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Gross profit %, inventory turnover and days in inventory</h3>
        <Source>Week 5, slide 34</Source>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Field label="Net sales revenue" value={ns} onChange={setNs} />
        <Field label="Gross profit" value={gp} onChange={setGp} />
        <Field label="Cost of sales" value={cos} onChange={setCos} />
        <Field label="Opening inventory" value={open} onChange={setOpen} />
        <Field label="Closing inventory" value={close} onChange={setClose} />
      </div>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
          Gross profit % = <span className="font-mono font-bold">{Number.isFinite(gpp) ? `${(gpp * 100).toFixed(1)}%` : '–'}</span>
        </div>
        <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
          Inventory turnover = <span className="font-mono font-bold">{Number.isFinite(turn) ? `${turn.toFixed(2)} times` : '–'}</span>
          <div className="text-xs text-slate-500">average inventory ${money(avg)}</div>
        </div>
        <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
          Days in inventory = <span className="font-mono font-bold">{Number.isFinite(days) ? `${days.toFixed(1)} days` : '–'}</span>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">Net sales, gross profit, cost of sales and closing inventory are Greg’s Tunes figures from slides 31–33. The opening inventory of $35,000 is an assumed figure (the slides do not give one), so change it to try other cases.</p>
    </div>
  )
}
