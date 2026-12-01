import { useState } from 'react'
import { Plot, Line, Dot, Guide, Text, Arrow, DiagramCard, Slider, Seg, C, fmt2 } from '../Plot'

/* Data from Week 1 lecture, slide 24 (pizza and beer PPF). */
const PPF = [
  { beer: 0, pizza: 50 },
  { beer: 10, pizza: 45 },
  { beer: 17, pizza: 35 },
  { beer: 22, pizza: 20 },
  { beer: 25, pizza: 0 },
]

function pizzaOn(beer, scale = 1) {
  const b = beer / scale
  if (b <= 0) return 50 * scale
  if (b >= 25) return 0
  for (let i = 0; i < PPF.length - 1; i++) {
    const a = PPF[i]
    const c = PPF[i + 1]
    if (b >= a.beer && b <= c.beer) return (a.pizza + ((b - a.beer) / (c.beer - a.beer)) * (c.pizza - a.pizza)) * scale
  }
  return 0
}

/** Smooth path through the PPF points (Catmull-Rom → cubic Bézier) */
function smooth(points) {
  const out = []
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] || p2
    for (let t = 0; t <= 1; t += 0.1) {
      const t2 = t * t
      const t3 = t2 * t
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
      const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      out.push([x, Math.max(0, y)])
    }
  }
  out.push(points[points.length - 1])
  return out
}

export function PPFExplorer() {
  const [mode, setMode] = useState('oc')
  const [seg, setSeg] = useState(0)
  const [pick, setPick] = useState({ beer: 8, pizza: 25 })
  const [growth, setGrowth] = useState(false)
  const pts = PPF.map((p) => [p.beer, p.pizza])
  const a = PPF[seg]
  const b = PPF[seg + 1]
  const given = a.pizza - b.pizza
  const gained = b.beer - a.beer

  const on = pizzaOn(pick.beer)
  const status = pick.pizza > on + 1.2 ? 'outside' : pick.pizza < on - 1.2 ? 'inside' : 'on'

  return (
    <DiagramCard
      title="PPF explorer: pizza and beer"
      source="Data: Week 1 lecture, slide 24"
      controls={
        <div>
          <Seg
            value={mode}
            onChange={setMode}
            options={[
              ['oc', 'Opportunity cost'],
              ['classify', 'Classify a point'],
            ]}
          />
          {mode === 'oc' ? (
            <div className="mt-3">
              <p className="text-sm text-slate-500">Pick a move along the PPF (more beer, less pizza):</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PPF.slice(0, -1).map((p, i) => (
                  <button key={i} className={i === seg ? 'btn-primary !px-3 !py-1.5' : 'btn-soft !px-3 !py-1.5'} onClick={() => setSeg(i)}>
                    {i + 1}→{i + 2}
                  </button>
                ))}
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
                <div>
                  Pizza given up: {a.pizza} − {b.pizza} = <b>{given}</b>
                </div>
                <div>
                  Beer gained: {b.beer} − {a.beer} = <b>{gained}</b>
                </div>
                <div className="mt-1 font-mono">
                  OC of 1 beer = {given} ÷ {gained} = <b className="text-brand-700 dark:text-brand-300">{fmt2(given / gained)} pizzas</b>
                </div>
              </div>
              <p className="mt-2 text-sm">
                Click through the moves: each extra beer costs <b>more and more pizza</b> (0.5 → 1.43 → 3 → 6.67). That rising opportunity cost is why the PPF bows outwards.
              </p>
            </div>
          ) : (
            <div className="mt-3 text-sm">
              <p>Click or tap anywhere on the graph to place a production point.</p>
              <div
                className={`mt-3 rounded-xl p-3 font-medium ${
                  status === 'inside'
                    ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                    : status === 'outside'
                      ? 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                      : 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                }`}
              >
                ({fmt2(pick.beer)} beer, {fmt2(pick.pizza)} pizza) is{' '}
                {status === 'inside' && 'INSIDE the PPF: attainable but inefficient. Some resources are idle or wasted.'}
                {status === 'on' && 'ON the PPF: attainable and efficient (productive efficiency).'}
                {status === 'outside' && 'OUTSIDE the PPF: unattainable with today’s resources and technology (scarcity).'}
              </div>
              <label className="mt-3 flex items-center gap-2">
                <input type="checkbox" checked={growth} onChange={(e) => setGrowth(e.target.checked)} className="h-4 w-4 accent-brand-600" />
                Show economic growth (PPF shifts outwards)
              </label>
              {growth && <p className="mt-1 text-slate-500">With more resources or better technology, a point that was unattainable can become attainable.</p>}
            </div>
          )}
        </div>
      }
    >
      <Plot
        xMax={34}
        yMax={66}
        xTicks={[0, 5, 10, 15, 20, 25, 30]}
        yTicks={[0, 10, 20, 30, 40, 50, 60]}
        xLabel="Quantity of beer"
        yLabel="Quantity of pizza"
        title="Production possibility frontier for pizza and beer"
        onPointer={mode === 'classify' ? (x, y, t) => t === 'click' && setPick({ beer: x, pizza: y }) : undefined}
      >
        {growth && mode === 'classify' && <Line points={smooth(pts.map(([x, y]) => [x * 1.25, y * 1.25]))} color={C.alt} dashed label="PPF₂" labelDy={-6} />}
        <Line points={smooth(pts)} color={C.demand} label="PPF" labelDy={-6} />
        {mode === 'oc' && (
          <>
            <Guide x={a.beer} y={a.pizza} />
            <Guide x={b.beer} y={b.pizza} />
            <Arrow from={[a.beer + 0.6, a.pizza - 0.6]} to={[b.beer - 0.5, b.pizza + 1]} color={C.supply} />
          </>
        )}
        {PPF.map((p, i) => (
          <Dot
            key={i}
            x={p.beer}
            y={p.pizza}
            color={mode === 'oc' && (i === seg || i === seg + 1) ? C.supply : C.demand}
            label={`${i + 1}`}
            dx={i === 0 ? 8 : 6}
            onClick={mode === 'oc' && i < PPF.length - 1 ? () => setSeg(i) : undefined}
          />
        ))}
        {mode === 'classify' && (
          <>
            <Dot x={pick.beer} y={pick.pizza} color={status === 'inside' ? '#d97706' : status === 'outside' ? '#e11d48' : '#059669'} r={7} ring />
            <Text x={pick.beer + 1} y={pick.pizza + 3} color={C.text}>
              {status}
            </Text>
          </>
        )}
      </Plot>
    </DiagramCard>
  )
}

/* Workshop 1, Q9: marginal benefit and marginal cost of beer. */
const MBMC = [
  { q: 1, mb: 6, mc: 1.5 },
  { q: 2, mb: 5, mc: 2 },
  { q: 3, mb: 4, mc: 2.5 },
  { q: 4, mb: 3, mc: 3 },
  { q: 5, mb: 2, mc: 3.5 },
  { q: 6, mb: 1, mc: 4 },
]

export function MarginalExplorer() {
  const [q, setQ] = useState(1)
  const row = MBMC[q - 1]
  const diff = row.mb - row.mc
  return (
    <DiagramCard
      title="Thinking at the margin: MB vs MC"
      source="Data: Week 1 workshop, Q9"
      controls={
        <div>
          <Slider label="Unit of beer being considered" value={q} min={1} max={6} onChange={setQ} />
          <table className="mt-2 w-full text-sm">
            <tbody>
              <tr>
                <td className="py-1">Marginal benefit (MB)</td>
                <td className="text-right font-mono font-bold" style={{ color: C.demand }}>
                  ${fmt2(row.mb)}
                </td>
              </tr>
              <tr>
                <td className="py-1">Marginal cost (MC)</td>
                <td className="text-right font-mono font-bold" style={{ color: C.supply }}>
                  ${fmt2(row.mc)}
                </td>
              </tr>
              <tr className="border-t border-slate-200 dark:border-slate-700">
                <td className="py-1">MB − MC</td>
                <td className="text-right font-mono font-bold">${fmt2(diff)}</td>
              </tr>
            </tbody>
          </table>
          <div
            className={`mt-3 rounded-xl p-3 text-sm font-medium ${diff > 0 ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200' : diff === 0 ? 'bg-brand-50 text-brand-900 dark:bg-brand-950/50 dark:text-brand-200' : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'}`}
          >
            {diff > 0 && `Unit ${q} adds more benefit than it costs, so a rational person consumes it and keeps going.`}
            {diff === 0 && `MB = MC at unit ${q}. This is the best (optimal) quantity. Stop here.`}
            {diff < 0 && `Unit ${q} costs more than the benefit it brings. A rational person would not consume it.`}
          </div>
        </div>
      }
    >
      <Plot xMin={0} xMax={7} yMax={7} xTicks={[1, 2, 3, 4, 5, 6]} yTicks={[0, 1, 2, 3, 4, 5, 6]} xLabel="Quantity of beer" yLabel="$ per unit" yFmt={(v) => `$${v}`} title="Marginal benefit and marginal cost">
        <Line points={MBMC.map((r) => [r.q, r.mb])} color={C.demand} label="MB" />
        <Line points={MBMC.map((r) => [r.q, r.mc])} color={C.supply} label="MC" />
        <Guide x={4} y={3} xText="Q* = 4" />
        {MBMC.map((r) => (
          <g key={r.q}>
            <Dot x={r.q} y={r.mb} color={C.demand} r={r.q === q ? 7 : 4} />
            <Dot x={r.q} y={r.mc} color={C.supply} r={r.q === q ? 7 : 4} />
          </g>
        ))}
      </Plot>
    </DiagramCard>
  )
}
