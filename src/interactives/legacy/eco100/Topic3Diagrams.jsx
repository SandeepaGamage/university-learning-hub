import { useState } from 'react'
import { Plot, Line, Curve, Dot, Guide, Area, Text, DiagramCard, Slider, Seg, C, fmt2, money } from '../Plot'

const MODES = {
  PED: { name: 'Price elasticity of demand', x: 'Price (P)', y: 'Quantity demanded (Qd)', xs: ['P1', 'P2'], ys: ['Q1', 'Q2'] },
  IED: { name: 'Income elasticity of demand', x: 'Income (Y)', y: 'Quantity demanded (Qd)', xs: ['Y1', 'Y2'], ys: ['Q1', 'Q2'] },
  CED: { name: 'Cross elasticity of demand', x: 'Price of the OTHER good (Py)', y: 'Quantity demanded of this good (Qx)', xs: ['Py1', 'Py2'], ys: ['Qx1', 'Qx2'] },
  PES: { name: 'Price elasticity of supply', x: 'Price (P)', y: 'Quantity supplied (Qs)', xs: ['P1', 'P2'], ys: ['Q1', 'Q2'] },
}

const PRESETS = [
  { label: 'Lecture: $10 → $9', mode: 'PED', v: [10, 9, 2, 3], src: 'Week 3 lecture, slide 7' },
  { label: 'Bus fares', mode: 'PED', v: [0.5, 1, 1000, 600], src: 'Week 3 lecture, slide 17' },
  { label: 'Mutton', mode: 'PED', v: [15, 18, 50, 30], src: 'Week 3 lecture, slide 40' },
  { label: 'Running shoes', mode: 'PED', v: [140, 160, 300, 280], src: 'Week 3 workshop, Q2' },
  { label: 'Apple (case)', mode: 'PED', v: [1200, 1150, 50, 45], src: 'Assessment 2 case, Q1 to Q2 (units in millions)' },
  { label: 'Wine & income', mode: 'IED', v: [600, 800, 7, 5], src: 'Week 3 lecture, slide 23' },
  { label: 'Good Y & income', mode: 'IED', v: [30000, 50000, 20, 10], src: 'Week 3 lecture, slide 35' },
  { label: 'Mutton price → beef', mode: 'CED', v: [15, 18, 100, 150], src: 'Week 3 lecture, slide 40' },
  { label: 'Px $2→$3, Qy', mode: 'CED', v: [2, 3, 100, 200], src: 'Week 3 lecture, slide 39' },
]

function classify(mode, e) {
  if (mode === 'PED' || mode === 'PES') {
    const a = Math.abs(e)
    const word = mode === 'PED' ? 'demand' : 'supply'
    if (mode === 'PED' && e > 0) return 'Positive → price and quantity moved the SAME way, so demand must have SHIFTED. This number is not a price elasticity.'
    if (a === 0) return `Perfectly inelastic ${word} (|E| = 0)`
    if (a < 0.999) return `Inelastic ${word} (|E| < 1): quantity responds LESS than price`
    if (a <= 1.001) return `Unit elastic ${word} (|E| = 1)`
    return `Elastic ${word} (|E| > 1): quantity responds MORE than price`
  }
  if (mode === 'IED') return e > 0 ? 'Positive → NORMAL good (buy more when income rises)' : e < 0 ? 'Negative → INFERIOR good (buy less when income rises)' : 'Zero → demand does not respond to income'
  return e > 0 ? 'Positive → SUBSTITUTES (other good dearer → buy more of this one)' : e < 0 ? 'Negative → COMPLEMENTS (other good dearer → buy less of this one)' : 'Zero → unrelated goods'
}

export function ElasticityCalculator() {
  const [mode, setMode] = useState('PED')
  const [v, setV] = useState([10, 9, 2, 3])
  const [src, setSrc] = useState('Week 3 lecture, slide 7')
  const M = MODES[mode]
  const [x1, x2, q1, q2] = v
  const ok = x2 !== x1 && q1 + q2 !== 0 && x1 + x2 !== 0
  const a = (q2 - q1) / (q2 + q1)
  const b = (x2 + x1) / (x2 - x1)
  const e = a * b
  const set = (i, val) => {
    setSrc('Your own numbers')
    setV((o) => o.map((x, j) => (j === i ? val : x)))
  }

  return (
    <div className="card my-6 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold">Midpoint elasticity calculator</div>
        <Seg value={mode} onChange={(m) => { setMode(m); setSrc('Your own numbers') }} options={Object.keys(MODES).map((k) => [k, k])} />
      </div>
      <p className="text-sm text-slate-500">{M.name}. Try a lecture example:</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            className="btn-soft !px-2.5 !py-1 text-xs"
            onClick={() => {
              setMode(p.mode)
              setV(p.v)
              setSrc(p.src)
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[...M.xs, ...M.ys].map((lab, i) => (
          <label key={lab} className="text-sm">
            <span className="mb-1 block font-medium">{lab}</span>
            <input className="input font-mono" type="number" value={v[i]} onChange={(ev) => set(i, Number(ev.target.value))} />
          </label>
        ))}
      </div>
      <div className="mt-1 text-xs text-slate-500">
        {M.x}: {M.xs.join(' → ')} · {M.y}: {M.ys.join(' → ')} · Source: {src}
      </div>
      {ok ? (
        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 font-mono text-sm dark:bg-slate-800/60">
          <div>
            Step 1: ({M.ys[1]} − {M.ys[0]}) ÷ ({M.ys[1]} + {M.ys[0]}) = ({q2} − {q1}) ÷ ({q2} + {q1}) = <b>{fmt2(a)}</b>
          </div>
          <div>
            Step 2: ({M.xs[1]} + {M.xs[0]}) ÷ ({M.xs[1]} − {M.xs[0]}) = ({x2} + {x1}) ÷ ({x2} − {x1}) = <b>{fmt2(b)}</b>
          </div>
          <div>
            Step 3: {fmt2(a)} × {fmt2(b)} = <b className="text-base text-brand-700 dark:text-brand-300">{fmt2(e)}</b>
            {((mode === 'PED' && e <= 0) || mode === 'PES') && <span> → absolute value |{fmt2(e)}| = {fmt2(Math.abs(e))}</span>}
          </div>
          <div className="pt-1 font-sans font-semibold">{classify(mode, e)}</div>
          {mode === 'PED' && e <= 0 && (
            <div className="border-t border-slate-200 pt-2 font-sans dark:border-slate-700">
              Total revenue test: TR₁ = {x1} × {q1} = <b>{money(x1 * q1)}</b>, TR₂ = {x2} × {q2} = <b>{money(x2 * q2)}</b>.{' '}
              {x2 * q2 > x1 * q1 ? 'TR went UP' : x2 * q2 < x1 * q1 ? 'TR went DOWN' : 'TR unchanged'} while price went {x2 > x1 ? 'UP' : 'DOWN'}
              {' → '}
              {(x2 * q2 - x1 * q1) * (x2 - x1) > 0 ? 'same direction → inelastic ✔' : (x2 * q2 - x1 * q1) * (x2 - x1) < 0 ? 'opposite direction → elastic ✔' : 'unit elastic'}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">The two {M.xs[0][0] === 'Y' ? 'incomes' : 'prices'} must be different and the totals can’t be zero.</div>
      )}
    </div>
  )
}

/* Supplementary: elasticity changes along a straight-line demand curve (Week 3 slides 15–16). Demand P = 10 − Q. */
export function ElasticityAlongDemand() {
  const [q, setQ] = useState(3)
  const p = 10 - q
  const e = p / q // point elasticity for slope −1
  const tr = (x) => (10 - x) * x
  const zone = Math.abs(e - 1) < 0.05 ? 'unit' : e > 1 ? 'elastic' : 'inelastic'
  return (
    <DiagramCard
      title="Elasticity and total revenue along a demand curve"
      source="Illustration of Week 3 slide 16"
      controls={
        <div>
          <Slider label="Quantity sold" value={q} min={0.5} max={9.5} step={0.5} onChange={setQ} />
          <div className="grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
              P<div className="font-mono font-bold">{money(p)}</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
              TR = P×Q<div className="font-mono font-bold">{money(p * q)}</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
              |PED|<div className="font-mono font-bold">{fmt2(e)}</div>
            </div>
          </div>
          <div
            className={`mt-3 rounded-xl p-3 text-sm font-medium ${zone === 'elastic' ? 'bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200' : zone === 'inelastic' ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200' : 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'}`}
          >
            {zone === 'elastic' && 'Top part of the curve: ELASTIC. Cutting the price here RAISES total revenue (TR is still climbing).'}
            {zone === 'unit' && 'Middle of the curve: UNIT ELASTIC. Total revenue is at its MAXIMUM.'}
            {zone === 'inelastic' && 'Bottom part of the curve: INELASTIC. Cutting the price here LOWERS total revenue (TR is falling).'}
          </div>
          <p className="mt-2 text-xs text-slate-500">Why? At the top, price is high and quantity is low, so a $1 price change is a small % but the quantity change is a big %. At the bottom it is the reverse.</p>
        </div>
      }
    >
      <Plot height={250} xMax={10.5} yMax={10.5} xTicks={[0, 2, 4, 5, 6, 8, 10]} yTicks={[0, 2, 4, 5, 6, 8, 10]} xLabel="Quantity" yLabel="Price ($)" title="Demand curve">
        <Line points={[[0, 10], [5, 5]]} color={C.demand} width={4} />
        <Line points={[[5, 5], [10, 0]]} color={C.supply} width={4} />
        <Text x={1.2} y={8.6} color={C.demand}>elastic |e| &gt; 1</Text>
        <Text x={6.2} y={4.6} color={C.supply}>inelastic |e| &lt; 1</Text>
        <Dot x={5} y={5} color={C.alt} label="|e| = 1" />
        <Guide x={q} y={p} />
        <Dot x={q} y={p} color={C.text} r={6} ring />
      </Plot>
      <Plot height={220} xMax={10.5} yMax={28} xTicks={[0, 2, 4, 5, 6, 8, 10]} yTicks={[0, 5, 10, 15, 20, 25]} xLabel="Quantity" yLabel="Total revenue ($)" title="Total revenue curve">
        <Curve fn={tr} from={0} to={5} color={C.demand} />
        <Curve fn={tr} from={5} to={10} color={C.supply} />
        <Dot x={q} y={tr(q)} color={C.text} r={6} ring />
        <Text x={5} y={26.5} anchor="middle" color={C.alt}>max TR</Text>
      </Plot>
    </DiagramCard>
  )
}

const SHAPES = {
  pi: { t: 'Perfectly inelastic (PED = 0)', d: 'A vertical line. Price can change as much as it likes and quantity does not move at all. Lecture example: essentials such as life-saving medicine.', pts: [[5, 9], [5, 0.5]] },
  in: { t: 'Inelastic (PED < 1)', d: 'A steep line. A big price change causes only a small change in quantity (%ΔQd < %ΔP).', pts: [[3.5, 9.5], [6.5, 0.5]] },
  ue: { t: 'Unit elastic (PED = 1)', d: 'A curve bowed towards the origin. The % change in quantity exactly equals the % change in price, so total revenue does not change.', curve: true },
  el: { t: 'Elastic (PED > 1)', d: 'A flat line. A small price change causes a big change in quantity (%ΔQd > %ΔP).', pts: [[0.5, 7], [9.5, 3]] },
  pe: { t: 'Perfectly elastic (PED = ∞)', d: 'A horizontal line. At one price buyers take any amount; raise the price at all and quantity falls to zero. This is what a single firm faces in perfect competition (Topic 5).', pts: [[0.5, 5], [9.5, 5]] },
}

export function ElasticityShapes() {
  const [k, setK] = useState('in')
  const s = SHAPES[k]
  return (
    <DiagramCard
      title="The five demand-curve shapes"
      source="Week 3 lecture, slides 11–12"
      controls={
        <div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(SHAPES).map(([key, v]) => (
              <button key={key} className={key === k ? 'btn-primary !px-3 !py-1.5 text-xs' : 'btn-soft !px-3 !py-1.5 text-xs'} onClick={() => setK(key)}>
                {v.t.split(' (')[0]}
              </button>
            ))}
          </div>
          <h4 className="mt-3 font-bold">{s.t}</h4>
          <p className="mt-1">{s.d}</p>
        </div>
      }
    >
      <Plot height={260} xMax={10} yMax={10} xTicks={[]} yTicks={[]} xLabel="Quantity demanded" yLabel="Price" grid={false} title={s.t}>
        {s.curve ? <Curve fn={(x) => 12 / x} from={1.3} to={9.5} color={C.demand} width={4} label="D" /> : <Line points={s.pts} color={C.demand} width={4} label="D" />}
        {k === 'in' && (
          <>
            <Area x1={0} x2={0.25} y1={7} y2={3} color={C.supply} opacity={0.6} />
            <Area x1={4.25} x2={5.75} y1={0} y2={0.3} color={C.supply} opacity={0.6} />
          </>
        )}
        {k === 'el' && (
          <>
            <Area x1={0} x2={0.25} y1={5.9} y2={4.1} color={C.supply} opacity={0.6} />
            <Area x1={3} x2={7.5} y1={0} y2={0.3} color={C.supply} opacity={0.6} />
          </>
        )}
      </Plot>
    </DiagramCard>
  )
}
