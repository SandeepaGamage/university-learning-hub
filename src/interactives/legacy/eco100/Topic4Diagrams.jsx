import { useState } from 'react'
import { Plot, Line, Curve, Dot, Guide, Text, Area, DiagramCard, Slider, Seg, C, fmt2 } from '../Plot'

/* Week 4 lecture, slide 12: T-shirt factory. */
const TSHIRT = [
  { l: 0, tp: 0 },
  { l: 1, tp: 4 },
  { l: 2, tp: 10 },
  { l: 3, tp: 13 },
  { l: 4, tp: 15 },
  { l: 5, tp: 16 },
]

export function ProductCurves() {
  const [l, setL] = useState(3)
  const rows = TSHIRT.map((r, i) => ({ ...r, mp: i ? r.tp - TSHIRT[i - 1].tp : null, ap: r.l ? r.tp / r.l : null }))
  const r = rows[l]
  return (
    <DiagramCard
      title="Total, marginal and average product"
      source="Data: Week 4 lecture, slide 12"
      controls={
        <div>
          <Slider label="Number of workers" value={l} min={1} max={5} onChange={setL} />
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th>Workers</th>
                <th className="text-right">TP</th>
                <th className="text-right">MP</th>
                <th className="text-right">AP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.l} className={`border-t border-slate-200 dark:border-slate-800 ${x.l === l ? 'bg-brand-50 font-bold dark:bg-brand-950/50' : ''}`}>
                  <td className="py-1">{x.l}</td>
                  <td className="text-right font-mono">{x.tp}</td>
                  <td className="text-right font-mono">{x.mp ?? '–'}</td>
                  <td className="text-right font-mono">{x.ap ? fmt2(x.ap) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
            MP of worker {l} = {r.tp} − {TSHIRT[l - 1].tp} = <b>{r.mp}</b> shirts. AP = {r.tp} ÷ {l} = <b>{fmt2(r.ap)}</b>.
            <div className="mt-1">
              {l <= 2 ? 'MP is still rising: workers can specialise and share the machines well.' : 'MP is falling: diminishing returns! The fixed machines and space are being shared by more workers.'}{' '}
              {r.mp > r.ap ? 'MP > AP, so AP is rising.' : 'MP < AP, so AP is falling.'}
            </div>
          </div>
        </div>
      }
    >
      <Plot height={230} xMax={5.5} yMax={18} xTicks={[0, 1, 2, 3, 4, 5]} yTicks={[0, 4, 8, 12, 16]} xLabel="Workers (labour)" yLabel="Total product" title="Total product curve">
        <Line points={rows.map((x) => [x.l, x.tp])} color={C.demand} label="TP" />
        <Guide x={l} y={r.tp} />
        {rows.map((x) => (
          <Dot key={x.l} x={x.l} y={x.tp} color={C.demand} r={x.l === l ? 7 : 4} />
        ))}
      </Plot>
      <Plot height={210} xMax={5.5} yMax={7} xTicks={[0, 1, 2, 3, 4, 5]} yTicks={[0, 2, 4, 6]} xLabel="Workers (labour)" yLabel="Shirts per worker" title="Marginal and average product">
        <Line points={rows.slice(1).map((x) => [x.l, x.mp])} color={C.pink} label="MP" />
        <Line points={rows.slice(1).map((x) => [x.l, x.ap])} color={C.alt} label="AP" labelDy={-8} />
        <Dot x={l} y={r.mp} color={C.pink} r={6} />
        <Dot x={l} y={r.ap} color={C.alt} r={6} />
      </Plot>
    </DiagramCard>
  )
}

const COST_PRESETS = {
  ws6: { label: 'Workshop 4, Q6', fc: 50, vc: [0, 15, 22, 33, 56, 90, 130] },
  ws3: { label: 'Workshop 4, Q3', fc: 50, vc: [0, 30, 55, 75, 105, 145, 200] },
  ws5: { label: 'Workshop 5, Q1', fc: 100, vc: [0, 120, 200, 290, 430, 590] },
}

export function CostExplorer() {
  const [key, setKey] = useState('ws6')
  const [fc, setFc] = useState(COST_PRESETS.ws6.fc)
  const [vc, setVc] = useState(COST_PRESETS.ws6.vc)
  const [sel, setSel] = useState(3)
  const load = (k) => {
    setKey(k)
    setFc(COST_PRESETS[k].fc)
    setVc(COST_PRESETS[k].vc)
    setSel(3)
  }
  const rows = vc.map((v, q) => {
    const tc = fc + v
    return {
      q,
      tvc: v,
      tc,
      mc: q ? tc - (fc + vc[q - 1]) : null,
      afc: q ? fc / q : null,
      avc: q ? v / q : null,
      atc: q ? tc / q : null,
    }
  })
  const data = rows.slice(1)
  const yMax = Math.ceil(Math.max(...data.map((r) => Math.max(r.atc, r.mc, r.afc))) / 10) * 10 + 10
  const r = rows[Math.min(sel, rows.length - 1)]

  return (
    <DiagramCard
      title="Cost table → cost curves"
      source="Data: Week 4 & 5 workshops"
      controls={
        <div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(COST_PRESETS).map(([k, p]) => (
              <button key={k} className={k === key ? 'btn-primary !px-2.5 !py-1 text-xs' : 'btn-soft !px-2.5 !py-1 text-xs'} onClick={() => load(k)}>
                {p.label}
              </button>
            ))}
          </div>
          <label className="mt-3 block text-sm">
            Total fixed cost (TFC)
            <input className="input mt-1 font-mono" type="number" value={fc} onChange={(e) => setFc(Number(e.target.value))} />
          </label>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-xs">
              <thead>
                <tr className="text-left text-slate-500">
                  {['Q', 'TVC', 'TC', 'MC', 'AFC', 'AVC', 'ATC'].map((h) => (
                    <th key={h} className="px-1 py-1 text-right first:text-left">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.q} onClick={() => x.q && setSel(x.q)} className={`cursor-pointer border-t border-slate-200 dark:border-slate-800 ${x.q === sel ? 'bg-brand-50 font-bold dark:bg-brand-950/50' : ''}`}>
                    <td className="px-1 py-1">{x.q}</td>
                    <td className="px-1 text-right">
                      <input
                        aria-label={`TVC at output ${x.q}`}
                        className="w-14 rounded border border-slate-300 bg-transparent px-1 text-right font-mono dark:border-slate-700"
                        type="number"
                        value={x.tvc}
                        disabled={x.q === 0}
                        onChange={(e) => setVc((o) => o.map((v, i) => (i === x.q ? Number(e.target.value) : v)))}
                      />
                    </td>
                    {['tc', 'mc', 'afc', 'avc', 'atc'].map((c) => (
                      <td key={c} className="px-1 text-right font-mono">
                        {x[c] == null ? '–' : fmt2(x[c])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {r.q > 0 && (
            <div className="mt-3 space-y-0.5 rounded-xl bg-slate-50 p-3 font-mono text-xs dark:bg-slate-800/60">
              <div>TC = TFC + TVC = {fc} + {r.tvc} = {r.tc}</div>
              <div>MC = ΔTC ÷ ΔQ = {r.tc} − {rows[r.q - 1].tc} = {fmt2(r.mc)}</div>
              <div>AFC = {fc} ÷ {r.q} = {fmt2(r.afc)}</div>
              <div>AVC = {r.tvc} ÷ {r.q} = {fmt2(r.avc)}</div>
              <div>ATC = {r.tc} ÷ {r.q} = {fmt2(r.atc)} (= AFC + AVC)</div>
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">Edit any TVC number and watch the curves redraw. Click a row to see its calculations.</p>
        </div>
      }
    >
      <Plot xMin={0} xMax={rows.length - 0.5} yMax={yMax} xTicks={data.map((x) => x.q)} yTicks={[0, yMax / 4, yMax / 2, (3 * yMax) / 4, yMax].map(Math.round)} xLabel="Output (Q)" yLabel="$ per unit" title="Short-run cost curves">
        <Line points={data.map((x) => [x.q, x.afc])} color={C.teal} label="AFC" />
        <Line points={data.map((x) => [x.q, x.avc])} color={C.purple} label="AVC" />
        <Line points={data.map((x) => [x.q, x.atc])} color={C.demand} label="ATC" labelDy={-4} />
        <Line points={data.map((x) => [x.q, x.mc])} color={C.pink} label="MC" labelDy={-4} />
        {data.map((x) => (
          <g key={x.q}>
            <Dot x={x.q} y={x.atc} color={C.demand} r={x.q === sel ? 6 : 3} />
            <Dot x={x.q} y={x.mc} color={C.pink} r={x.q === sel ? 6 : 3} />
            <Dot x={x.q} y={x.avc} color={C.purple} r={x.q === sel ? 6 : 3} />
          </g>
        ))}
      </Plot>
      <p className="mt-2 text-xs text-slate-500">MC is plotted at each whole unit (the cost of producing that unit). Notice MC cuts AVC and ATC near their lowest points.</p>
    </DiagramCard>
  )
}

export function LRACDiagram() {
  const [show, setShow] = useState('both')
  const flat = (q) => (q < 15 ? 6.6 + 0.03 * (15 - q) ** 2 : q > 20 ? 6.6 + 0.035 * (q - 20) ** 2 : 6.6)
  const sr = [
    [10, 7.5],
    [15, 6.6],
    [20, 6.6],
    [25, 7.3],
  ]
  return (
    <DiagramCard
      title="Long-run average cost (LRAC)"
      source="Based on Week 4 lecture, slides 28–29"
      controls={
        <div>
          <Seg value={show} onChange={setShow} options={[['both', 'LRAC + plants'], ['lrac', 'LRAC only']]} />
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <b style={{ color: C.alt }}>Economies of scale</b>: LRAC falls as output grows (bigger plants are cheaper per unit).
            </li>
            <li>
              <b style={{ color: C.demand }}>Constant returns to scale</b>: LRAC stays flat.
            </li>
            <li>
              <b style={{ color: C.pink }}>Diseconomies of scale</b>: LRAC rises (e.g. extra layers of management, slower communication).
            </li>
          </ul>
          <p className="mt-2 text-sm text-slate-500">Each faint U is a short-run ATC for one plant size. The LRAC is the lowest-cost envelope underneath them: in the long run the firm picks whichever plant gives the lowest average cost for the output it plans.</p>
        </div>
      }
    >
      <Plot xMax={32} yMax={10} xTicks={[0, 5, 10, 15, 20, 25, 30]} yTicks={[6, 7, 8, 9]} yMin={5} xLabel="Output" yLabel="Average cost ($)" title="LRAC curve">
        <Area x1={0} x2={15} y1={5} y2={10} color={C.alt} opacity={0.06} />
        <Area x1={20} x2={32} y1={5} y2={10} color={C.pink} opacity={0.06} />
        {show === 'both' && sr.map(([q0, c0], i) => <Curve key={i} fn={(q) => c0 + 0.045 * (q - q0) ** 2} from={q0 - 6} to={q0 + 6} color={C.muted} width={2} opacity={0.7} label={`ATC${i + 1}`} />)}
        <Curve fn={flat} from={3} to={30} color={C.supply} width={4} label="LRAC" />
        <Text x={7} y={9.6} color={C.alt} anchor="middle">economies</Text>
        <Text x={17.5} y={9.6} color={C.demand} anchor="middle">constant</Text>
        <Text x={26} y={9.6} color={C.pink} anchor="middle">diseconomies</Text>
      </Plot>
    </DiagramCard>
  )
}

