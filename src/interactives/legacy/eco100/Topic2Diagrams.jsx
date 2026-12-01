import { useState } from 'react'
import { Plot, Line, Dot, Guide, Area, DiagramCard, Slider, Seg, C, fmt2, money } from '../Plot'

/*
 * Week 2 lecture, slides 8, 18 and 26:
 *   Demand  P = 6 − 0.1Q   ⇔  Qd = 60 − 10P
 *   Supply  P = −3 + 0.2Q  ⇔  Qs = 15 + 5P
 *   Equilibrium Q = 30, P = $3
 * Shifts are modelled as a change in quantity at every price (a sideways shift of the curve).
 */
const qd = (p, s) => 60 - 10 * p + s
const qs = (p, s) => 15 + 5 * p + s

export function SupplyDemandLab() {
  const [dS, setDS] = useState(0)
  const [sS, setSS] = useState(0)
  const [mode, setMode] = useState('shift')
  const [price, setPrice] = useState(4)

  const pe = (45 + dS - sS) / 15
  const qe = qs(pe, sS)
  const Qd = Math.max(0, qd(price, dS))
  const Qs = Math.max(0, qs(price, sS))
  const gap = Qs - Qd

  const dLine = (s) => [
    [Math.max(0, qd(7, s)), 7],
    [qd(0, s), 0],
  ].map(([q, p]) => (q < 0 ? [0, (60 + s) / 10] : [q, p]))
  const sLine = (s) => {
    const pStart = Math.max(0, -(15 + s) / 5)
    return [
      [qs(pStart, s), pStart],
      [qs(7, s), 7],
    ]
  }

  const preset = (d, s) => {
    setMode('shift')
    setDS(d)
    setSS(s)
  }

  const dir = (v) => (v > 0.001 ? 'up' : v < -0.001 ? 'down' : 'unchanged')

  return (
    <DiagramCard
      title="Supply and demand lab"
      source="Curves: Week 2 lecture, slides 8, 18, 26"
      controls={
        <div>
          <Seg
            value={mode}
            onChange={setMode}
            options={[
              ['shift', 'Shift the curves'],
              ['price', 'Set the price'],
            ]}
          />
          {mode === 'shift' ? (
            <div className="mt-3">
              <Slider label="Demand shift (units at every price)" value={dS} min={-20} max={20} onChange={setDS} fmt={(v) => (v > 0 ? `+${v} → right` : v < 0 ? `${v} → left` : '0')} />
              <Slider label="Supply shift (units at every price)" value={sS} min={-20} max={20} onChange={setSS} fmt={(v) => (v > 0 ? `+${v} → right` : v < 0 ? `${v} → left` : '0')} />
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                <button className="btn-soft !px-2.5 !py-1" onClick={() => preset(0, -15)}>
                  Cyclone destroys bananas
                </button>
                <button className="btn-soft !px-2.5 !py-1" onClick={() => preset(15, 0)}>
                  Study: chips raise grades
                </button>
                <button className="btn-soft !px-2.5 !py-1" onClick={() => preset(0, 15)}>
                  Better technology
                </button>
                <button className="btn-ghost !px-2.5 !py-1" onClick={() => preset(0, 0)}>
                  Reset
                </button>
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
                <div>
                  New equilibrium price: <b>{money(pe)}</b> <span className="text-slate-500">(was $3.00, {dir(pe - 3)})</span>
                </div>
                <div>
                  New equilibrium quantity: <b>{fmt2(qe)}</b> <span className="text-slate-500">(was 30, {dir(qe - 30)})</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-3">
              <Slider label="Price set in the market" value={price} min={0.5} max={5.5} step={0.5} onChange={setPrice} fmt={money} />
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  Qd = <b style={{ color: C.demand }}>{fmt2(Qd)}</b>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  Qs = <b style={{ color: C.supply }}>{fmt2(Qs)}</b>
                </div>
              </div>
              <div
                className={`mt-3 rounded-xl p-3 text-sm font-medium ${Math.abs(gap) < 0.01 ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200' : gap > 0 ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200' : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'}`}
              >
                {Math.abs(gap) < 0.01 && 'Qd = Qs. The market clears: this is equilibrium.'}
                {gap > 0.01 && `SURPLUS of ${fmt2(gap)} units (Qs > Qd). Sellers are stuck with stock, so they cut the price → price falls towards equilibrium.`}
                {gap < -0.01 && `SHORTAGE of ${fmt2(-gap)} units (Qd > Qs). Buyers compete for scarce goods and bid the price up → price rises towards equilibrium.`}
              </div>
            </div>
          )}
        </div>
      }
    >
      <Plot xMax={80} yMax={7} xTicks={[0, 10, 20, 30, 40, 50, 60, 70]} yTicks={[0, 1, 2, 3, 4, 5, 6]} xLabel="Quantity" yLabel="Price ($)" yFmt={(v) => `$${v}`} title="Supply and demand diagram">
        {mode === 'shift' && (dS !== 0 || sS !== 0) && (
          <>
            <Line points={dLine(0)} color={C.demand} opacity={0.3} width={2} dashed />
            <Line points={sLine(0)} color={C.supply} opacity={0.3} width={2} dashed />
            <Dot x={30} y={3} color={C.muted} r={4} label="E₁" dy={16} />
          </>
        )}
        {mode === 'price' && Math.abs(gap) > 0.01 && (
          <>
            <Area x1={Math.min(Qd, Qs)} x2={Math.max(Qd, Qs)} y1={price - 0.08} y2={price + 0.08} color={gap > 0 ? '#d97706' : '#e11d48'} opacity={0.6} />
            <Guide x={Qd} y={price} toY={false} color={C.demand} />
            <Guide x={Qs} y={price} toY={false} color={C.supply} />
          </>
        )}
        <Line points={dLine(mode === 'shift' ? dS : 0)} color={C.demand} label="D" labelAt="end" labelDy={-4} />
        <Line points={sLine(mode === 'shift' ? sS : 0)} color={C.supply} label="S" labelDy={4} />
        {mode === 'shift' ? (
          <>
            <Guide x={qe} y={pe} xText={`Qe ${fmt2(qe)}`} yText={money(pe)} />
            <Dot x={qe} y={pe} color={C.alt} r={6} label="E" />
          </>
        ) : (
          <>
            <Guide x={30} y={3} />
            <Dot x={30} y={3} color={C.alt} r={5} label="E" />
          </>
        )}
      </Plot>
    </DiagramCard>
  )
}

/* Week 2 lecture slide 7: individual demand schedules added to market demand. */
const PEOPLE = ['Fred', 'Nick', 'Mary', 'Beth', 'Joe', 'Jane']
const SCHED = {
  1: [10, 8, 10, 11, 6, 5],
  2: [8, 7, 8, 8, 5, 4],
  3: [6, 6, 6, 6, 3, 3],
  4: [3, 5, 5, 3, 2, 2],
  5: [2, 4, 3, 1, 0, 0],
}

export function MarketDemandBuilder() {
  const [on, setOn] = useState(PEOPLE.map(() => true))
  const market = Object.entries(SCHED).map(([p, qs]) => [qs.reduce((a, q, i) => a + (on[i] ? q : 0), 0), Number(p)])
  return (
    <DiagramCard
      title="From individual to market demand"
      source="Data: Week 2 lecture, slide 7"
      controls={
        <div>
          <p className="text-sm">Switch buyers on or off. The market demand curve is the sum of everyone’s quantity at each price (adding sideways).</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PEOPLE.map((n, i) => (
              <button key={n} className={on[i] ? 'btn-primary !px-3 !py-1.5' : 'btn-ghost !px-3 !py-1.5 ring-1 ring-slate-300 dark:ring-slate-700'} onClick={() => setOn((o) => o.map((v, j) => (j === i ? !v : v)))}>
                {n}
              </button>
            ))}
          </div>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="py-1">Price</th>
                <th className="py-1 text-right">Market Qd</th>
              </tr>
            </thead>
            <tbody>
              {market.map(([q, p]) => (
                <tr key={p} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-1">${p}.00</td>
                  <td className="py-1 text-right font-mono font-bold">{q}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-sm text-slate-500">Fewer buyers → the market demand curve shifts left. This is why “number of buyers / population” is a determinant of demand.</p>
        </div>
      }
    >
      <Plot xMax={60} yMax={6} xTicks={[0, 10, 20, 30, 40, 50, 60]} yTicks={[0, 1, 2, 3, 4, 5, 6]} xLabel="Quantity demanded" yLabel="Price ($)" yFmt={(v) => `$${v}`} title="Market demand curve">
        <Line points={[[50, 1], [40, 2], [30, 3], [20, 4], [10, 5]]} color={C.muted} dashed width={2} />
        <Line points={market} color={C.demand} label="Market D" />
        {market.map(([q, p]) => (
          <Dot key={p} x={q} y={p} color={C.demand} r={4} />
        ))}
      </Plot>
    </DiagramCard>
  )
}
