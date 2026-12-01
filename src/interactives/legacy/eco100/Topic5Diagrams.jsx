import { useState } from 'react'
import { Plot, Line, Curve, Dot, Guide, Area, DiagramCard, Slider, Seg, C, fmt2, money } from '../Plot'

/* Week 5 workshop, Section A Q1 – perfectly competitive firm. */
const FIRM = { tfc: 100, tvc: [120, 200, 290, 430, 590] }

export function CompetitiveFirmTable() {
  const [p, setP] = useState(150)
  const rows = FIRM.tvc.map((v, i) => {
    const q = i + 1
    const tc = FIRM.tfc + v
    return { q, tvc: v, tc, tr: p * q, profit: p * q - tc, mc: i ? v - FIRM.tvc[i - 1] : v, avc: v / q, atc: tc / q }
  })
  const best = rows.reduce((a, b) => (b.profit > a.profit ? b : a))
  const be = rows.filter((r) => r.profit === 0).map((r) => r.q)
  return (
    <div className="card my-6 p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold">Profit-maximising output for a price taker</div>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Data: Week 5 workshop, Q1</span>
      </div>
      <p className="text-sm text-slate-500">The firm cannot choose its price, it can only choose how much to make. Move the market price and watch the best output change.</p>
      <Slider label="Market price (= MR for this firm)" value={p} min={60} max={200} step={10} onChange={setP} fmt={money} />
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              {['Output', 'TFC', 'TVC', 'TC', 'TR = P×Q', 'Profit = TR−TC', 'MC', 'AVC'].map((h) => (
                <th key={h} className="px-2 py-1 text-right first:text-left">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.q} className={`border-t border-slate-200 dark:border-slate-800 ${r.q === best.q ? 'bg-emerald-50 font-bold dark:bg-emerald-950/40' : ''}`}>
                <td className="px-2 py-1">{r.q}</td>
                <td className="px-2 text-right font-mono">{FIRM.tfc}</td>
                <td className="px-2 text-right font-mono">{r.tvc}</td>
                <td className="px-2 text-right font-mono">{r.tc}</td>
                <td className="px-2 text-right font-mono">{r.tr}</td>
                <td className={`px-2 text-right font-mono ${r.profit < 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{r.profit}</td>
                <td className="px-2 text-right font-mono">{r.mc}</td>
                <td className="px-2 text-right font-mono">{fmt2(r.avc)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
        Best output: <b>{best.q} units</b>, {best.profit >= 0 ? 'economic profit' : 'smallest loss'} of <b>{money(Math.abs(best.profit))}</b>.
        {be.length > 0 && <> Break-even (profit = 0) at {be.join(' and ')} unit{be.length > 1 ? 's' : ''}.</>}
        {best.profit < 0 && (
          <div className="mt-1">
            {p >= Math.min(...rows.map((r) => r.avc))
              ? 'Making a loss, but price still covers average variable cost at some output, so in the SHORT run it is better to keep producing (it pays part of the fixed cost).'
              : 'Price is below AVC at every output: the firm should SHUT DOWN in the short run (it would lose only its fixed cost of $100).'}
          </div>
        )}
      </div>
    </div>
  )
}

/*
 * Supplementary model to illustrate slides 28–30:
 *   Demand P = 100 − Q, MR = 100 − 2Q, TC = 1000 + 5Q + 0.5Q² → MC = 5 + Q, ATC = 1000/Q + 5 + 0.5Q
 */
export function MonopolyDiagram() {
  const [view, setView] = useState('mono')
  const qm = 95 / 3
  const pm = 100 - qm
  const atcm = 1000 / qm + 5 + 0.5 * qm
  const qc = 47.5
  const pc = 52.5
  return (
    <DiagramCard
      title="Monopoly: choosing Q and P"
      source="Supplementary model of Week 5 slides 28–30"
      controls={
        <div>
          <Seg value={view} onChange={setView} options={[['mono', 'Monopoly outcome'], ['compare', 'Compare with competition']]} />
          {view === 'mono' ? (
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
              <li>
                Find where <b>MR = MC</b> (point <b>A</b>). That gives the profit-maximising quantity Q<sub>MAX</sub> ≈ {fmt2(qm)}.
              </li>
              <li>
                Go straight <b>up to the demand curve</b> (point <b>B</b>) to find the highest price buyers will pay for that quantity: P ≈ {money(pm)}.
              </li>
              <li>
                Find the average total cost at that quantity (point <b>C</b>): ATC ≈ {money(atcm)}.
              </li>
              <li>
                Profit = (P − ATC) × Q = ({fmt2(pm)} − {fmt2(atcm)}) × {fmt2(qm)} ≈ <b>{money((pm - atcm) * qm)}</b>. That is the shaded box <b>BCDE</b>.
              </li>
            </ol>
          ) : (
            <div className="mt-3 space-y-2 text-sm">
              <p>
                A competitive industry produces where <b>P = MC</b>: Q ≈ {fmt2(qc)}, P ≈ {money(pc)}.
              </p>
              <p>
                The monopoly produces where <b>MR = MC</b> and then charges from the demand curve: Q ≈ {fmt2(qm)}, P ≈ {money(pm)}.
              </p>
              <p className="rounded-xl bg-amber-50 p-3 font-medium text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">Monopoly → HIGHER price and LOWER output than the competitive (efficient) market. P &gt; MR = MC.</p>
            </div>
          )}
        </div>
      }
    >
      <Plot xMax={80} yMax={110} xTicks={[0, 20, 40, 60, 80]} yTicks={[0, 20, 40, 60, 80, 100]} xLabel="Quantity" yLabel="Costs and revenue ($)" title="Monopoly diagram">
        {view === 'mono' && <Area x1={0} x2={qm} y1={atcm} y2={pm} color={C.supply} opacity={0.22} label="Profit" />}
        <Line points={[[0, 100], [80, 20]]} color={C.demand} label="Demand (AR)" labelDx={-60} labelDy={-8} />
        <Line points={[[0, 100], [50, 0]]} color={C.purple} label="MR" labelDy={-4} />
        <Curve fn={(q) => 5 + q} from={0} to={75} color={C.pink} label="MC" labelDy={4} />
        <Curve fn={(q) => 1000 / q + 5 + 0.5 * q} from={13} to={75} color={C.alt} label="ATC" labelDy={10} />
        {view === 'mono' ? (
          <>
            <Guide x={qm} y={pm} xText="Q MAX" yText="P (D)" />
            <Guide x={qm} y={atcm} toX={false} yText="E" />
            <Dot x={qm} y={5 + qm} color={C.text} label="A" />
            <Dot x={qm} y={pm} color={C.text} label="B" />
            <Dot x={qm} y={atcm} color={C.text} label="C" dy={16} />
          </>
        ) : (
          <>
            <Guide x={qm} y={pm} xText="Qm" yText="Pm" color={C.supply} />
            <Guide x={qc} y={pc} xText="Qc" yText="Pc" color={C.alt} />
            <Dot x={qm} y={pm} color={C.supply} label="Monopoly" />
            <Dot x={qc} y={pc} color={C.alt} label="Competitive" />
          </>
        )}
      </Plot>
    </DiagramCard>
  )
}

const GAMES = {
  cartel: {
    label: 'Cartel: cheat or conform',
    src: 'Tutorial 6 (accelerated), Q1',
    row: 'Firm B',
    col: 'Firm A',
    strat: ['Cheat', 'Conform'],
    // pay[r][c] = [row player payoff, column player payoff]
    pay: [
      [[0, 0], [3, -1]],
      [[-1, 3], [2, 2]],
    ],
    unit: '$',
    note: 'Reading the tutorial table: the first number in each cell is Firm B’s (row) profit and the second is Firm A’s (column) profit.',
  },
  kids: {
    label: 'Fast food: kids meals',
    src: 'Tutorial 6 (accelerated), Q2',
    row: 'Big W',
    col: 'Company O',
    strat: ['With kids meals', 'Without kids meals'],
    pay: [
      [[15, 9], [16, 8]],
      [[8, 16], [9, 15]],
    ],
    unit: '$M',
  },
  trade: {
    label: 'Trade negotiation',
    src: 'Tutorial 6 (accelerated), Q3',
    row: 'Country A',
    col: 'Country C',
    strat: ['Disagree', 'Agree'],
    pay: [
      [[500, 500], [1000, 400]],
      [[400, 1000], [600, 600]],
    ],
    unit: '',
  },
}

export function PayoffGame() {
  const [g, setG] = useState('trade')
  const [step, setStep] = useState(0)
  const G = GAMES[g]
  // best response of row player to each column choice, and of column player to each row choice
  const rowBest = [0, 1].map((c) => (G.pay[0][c][0] >= G.pay[1][c][0] ? 0 : 1))
  const colBest = [0, 1].map((r) => (G.pay[r][0][1] >= G.pay[r][1][1] ? 0 : 1))
  const rowDominant = rowBest[0] === rowBest[1] ? rowBest[0] : null
  const colDominant = colBest[0] === colBest[1] ? colBest[0] : null
  const nash = []
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) if (rowBest[c] === r && colBest[r] === c) nash.push([r, c])
  const total = (r, c) => G.pay[r][c][0] + G.pay[r][c][1]
  const bestTotal = Math.max(...[0, 1].flatMap((r) => [0, 1].map((c) => total(r, c))))
  const fmt = (v) => `${G.unit === '' ? '' : '$'}${v}${G.unit.replace('$', '')}`

  const steps = [
    `Look at ${G.row} first. Cover the column player's numbers and compare ${G.row}'s payoffs in each column.`,
    `If ${G.col} picks "${G.strat[0]}", ${G.row} gets ${fmt(G.pay[0][0][0])} (${G.strat[0]}) vs ${fmt(G.pay[1][0][0])} (${G.strat[1]}) → best: ${G.strat[rowBest[0]]}. If ${G.col} picks "${G.strat[1]}", ${G.row} gets ${fmt(G.pay[0][1][0])} vs ${fmt(G.pay[1][1][0])} → best: ${G.strat[rowBest[1]]}.`,
    rowDominant != null ? `${G.row} has a DOMINANT strategy: "${G.strat[rowDominant]}" (best whatever the other player does).` : `${G.row} has no dominant strategy: its best choice depends on what ${G.col} does.`,
    `Now ${G.col}: if ${G.row} picks "${G.strat[0]}" → best is ${G.strat[colBest[0]]}; if ${G.row} picks "${G.strat[1]}" → best is ${G.strat[colBest[1]]}. ${colDominant != null ? `Dominant strategy: "${G.strat[colDominant]}".` : 'No dominant strategy.'}`,
    nash.length
      ? `Nash equilibrium: ${nash.map(([r, c]) => `(${G.strat[r]}, ${G.strat[c]}) with payoffs ${fmt(G.pay[r][c][0])}, ${fmt(G.pay[r][c][1])}`).join(' and ')}. Neither player can do better by changing only their own choice.`
      : 'No pure-strategy Nash equilibrium.',
    nash.length && total(...nash[0]) < bestTotal
      ? `But the total payoff at the Nash equilibrium (${total(...nash[0])}) is LOWER than the best possible total (${bestTotal}). Both would be better off cooperating, yet self-interest pulls them away. This is a PRISONER’S DILEMMA (a sub-optimal outcome).`
      : 'Here the Nash equilibrium also gives the highest total payoff, so it is not a prisoner’s dilemma.',
  ]

  return (
    <div className="card my-6 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold">Payoff matrix: find the dominant strategy and Nash equilibrium</div>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{G.src}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(GAMES).map(([k, v]) => (
          <button
            key={k}
            className={k === g ? 'btn-primary !px-2.5 !py-1 text-xs' : 'btn-soft !px-2.5 !py-1 text-xs'}
            onClick={() => {
              setG(k)
              setStep(0)
            }}
          >
            {v.label}
          </button>
        ))}
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="mx-auto min-w-[360px] border-collapse text-center text-sm">
          <thead>
            <tr>
              <th />
              <th colSpan={2} className="pb-2 text-xs font-bold uppercase tracking-wide" style={{ color: C.supply }}>
                {G.col}
              </th>
            </tr>
            <tr>
              <th />
              {G.strat.map((s) => (
                <th key={s} className="border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[0, 1].map((r) => (
              <tr key={r}>
                <th className="border border-slate-200 bg-slate-50 px-3 py-2 text-left dark:border-slate-700 dark:bg-slate-800">
                  <div className="text-[10px] font-bold uppercase" style={{ color: C.demand }}>
                    {G.row}
                  </div>
                  {G.strat[r]}
                </th>
                {[0, 1].map((c) => {
                  const isNash = step >= 4 && nash.some(([a, b]) => a === r && b === c)
                  const rowStar = step >= 1 && rowBest[c] === r
                  const colStar = step >= 3 && colBest[r] === c
                  return (
                    <td key={c} className={`border border-slate-200 px-4 py-3 font-mono text-base dark:border-slate-700 ${isNash ? 'bg-emerald-100 dark:bg-emerald-900/40' : ''}`}>
                      <span style={{ color: C.demand }} className={rowStar ? 'font-extrabold underline' : ''}>
                        {fmt(G.pay[r][c][0])}
                      </span>
                      {', '}
                      <span style={{ color: C.supply }} className={colStar ? 'font-extrabold underline' : ''}>
                        {fmt(G.pay[r][c][1])}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {G.note && <p className="mt-2 text-center text-xs text-slate-500">{G.note}</p>}
      <ol className="mt-4 space-y-2">
        {steps.slice(0, step + 1).map((s, i) => (
          <li key={i} className="animate-fadeUp flex gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">
            <span className="font-mono text-xs font-bold text-slate-400">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex gap-2">
        {step < steps.length - 1 ? (
          <button className="btn-soft" onClick={() => setStep((s) => s + 1)}>
            Next step
          </button>
        ) : (
          <button className="btn-ghost" onClick={() => setStep(0)}>
            Start again
          </button>
        )}
      </div>
    </div>
  )
}
