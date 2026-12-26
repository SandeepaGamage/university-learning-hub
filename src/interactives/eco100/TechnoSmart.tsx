/** Interactive tools for the TechnoSmart case (ECO100 Assessment 2). They take no settings. */
import { useId, useState, type ReactNode } from 'react'
import { Area, Curve, DiagramCard, Dot, Guide, Line, Plot, Seg, Slider, Text, C } from '../legacy/Plot'
import { CASE, brand, checkMidpoint, mid, pct, plain, possessive, revenueChange, signed, split, usd, type Brand } from './technosmart.data'

const SOURCE = 'Assessment 2 case'
const brandOptions = CASE.map((b): [string, string] => [b.id, b.name])

const Say = ({ children }: { children: ReactNode }) => (
  <p className="!mb-0 mt-3 text-[15px] leading-7" aria-live="polite">
    {children}
  </p>
)

/** The part of a straight line (through a point, with a slope) that fits inside the graph. */
function fit(x0: number, y0: number, slope: number, [xa, xb]: number[], [ya, yb]: number[]): number[][] {
  const at = (x: number) => y0 + slope * (x - x0)
  const xs = [xa, xb, x0 + (ya - y0) / slope, x0 + (yb - y0) / slope].filter((x) => x >= xa - 1e-9 && x <= xb + 1e-9 && at(x) >= ya - 1e-6 && at(x) <= yb + 1e-6)
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)]
  return [
    [lo, at(lo)],
    [hi, at(hi)],
  ]
}

// ---------- Lesson 1 ----------

type Measure = 'q' | 'p' | 'r' | 's'
const MEASURES: Record<Measure, { label: string; get: (b: Brand) => [number | null, number]; show: (v: number) => string }> = {
  q: { label: 'Units', get: (b) => [b.q1 || null, b.q2], show: (v) => `${v}m` },
  p: { label: 'Price', get: (b) => [b.p1, b.p2], show: usd },
  r: { label: 'Revenue', get: (b) => [b.p1 === null ? null : b.p1 * b.q1, b.p2 * b.q2], show: (v) => `${usd(v)}m` },
  s: { label: 'Share', get: (b) => [b.s1 || null, b.s2], show: (v) => `${v}%` },
}

export function CaseExplorer() {
  const [m, setM] = useState<Measure>('q')
  const [id, setId] = useState('apple')
  const { get, show } = MEASURES[m]
  const max = Math.max(...CASE.flatMap((b) => get(b).map((v) => v ?? 0)))
  const b = brand(id)
  const [was, now] = get(b)
  const bar = (v: number | null, dark: boolean) => (
    <span className="flex items-center gap-2">
      <span className={`h-3 shrink-0 rounded-sm ${dark ? 'bg-black dark:bg-white' : 'bg-neutral-400 dark:bg-neutral-500'}`} style={{ width: `${((v ?? 0) / max) * 68}%` }} />
      <span className="whitespace-nowrap font-mono text-xs">{v === null ? 'not in market' : show(v)}</span>
    </span>
  )
  return (
    <DiagramCard
      title="Explore the case data"
      source={SOURCE}
      controls={
        <div>
          <Seg options={(Object.keys(MEASURES) as Measure[]).map((k): [Measure, string] => [k, MEASURES[k].label])} value={m} onChange={setM} />
          <Say>
            {was === null ? (
              <>
                <b>{b.name}</b> was not in the market in Quarter 1, so there is no old number to divide by and no percentage change.
              </>
            ) : was === now ? (
              <>
                <b>{b.name}</b>: {show(now)} both times, so the change is 0%.
              </>
            ) : (
              <>
                <b>{b.name}</b>: ({show(now)} − {show(was)}) ÷ {show(was)} × 100 = <b>{signed(pct(was, now))}</b>.
                {m === 's' && ` In plain terms, its share changed by ${Math.abs(now - was)} percentage points.`}
              </>
            )}
          </Say>
        </div>
      }
    >
      <div className="mb-2 flex gap-4 text-xs font-semibold">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-neutral-400 dark:bg-neutral-500" /> Quarter 1
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-black dark:bg-white" /> Quarter 2
        </span>
      </div>
      <div className="grid gap-1.5" role="group" aria-label="Brand">
        {CASE.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={x.id === id}
            onClick={() => setId(x.id)}
            className={`grid grid-cols-[6.5rem_1fr] items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${x.id === id ? 'border-accent-600' : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'}`}
          >
            <span className="font-semibold">{x.name}</span>
            <span className="grid gap-1">
              {bar(get(x)[0], false)}
              {bar(get(x)[1], true)}
            </span>
          </button>
        ))}
      </div>
    </DiagramCard>
  )
}

// ---------- Lesson 2 ----------

export function EntrySupplyShift() {
  const [v, setV] = useState(0)
  // Lines drawn through E1 (140m, $836) and E2 (about 150m, $743), as on slide 5.
  const shift = (25.5 * v) / 100
  const q = 140 + (6 * shift) / 15.3
  const p = 836 - 9.3 * (q - 140)
  const X = [110, 185]
  const Y = [450, 1100]
  return (
    <DiagramCard
      title="TechnoSmart enters the market"
      source={SOURCE}
      controls={
        <div>
          <Slider label="Extra phones offered at every price" value={v} min={0} max={100} onChange={setV} fmt={(x: number) => (x === 0 ? 'Not entered' : x === 100 ? 'Fully entered' : `${x}% in`)} />
          <Say>
            {v === 0 ? (
              'Before entry: 140 million phones at an average of $836. Drag the slider.'
            ) : (
              <>
                At the old $836 price, about <b>{shift.toFixed(0)} million</b> phones would go unsold. So the price falls to <b>{usd(p)}</b>, and quantity rises to <b>{q.toFixed(0)} million</b>.
                {v === 100 && ' That is E2 on slide 5. (The sketch shows a little more than TechnoSmart’s 22 million, because its lines were fitted to the two crossing points.)'}
              </>
            )}
          </Say>
        </div>
      }
    >
      <Plot xMin={X[0]} xMax={X[1]} yMin={Y[0]} yMax={Y[1]} xTicks={[120, 140, 160, 180]} yTicks={[500, 700, 900, 1100]} yFmt={usd} xLabel="Quantity (millions)" yLabel="Average price" title={`Supply and demand graph. The price is ${usd(p)} and the quantity is ${q.toFixed(0)} million.`}>
        <Line points={fit(140, 836, -9.3, X, Y)} color={C.demand} label="D" labelDx={-4} labelDy={-10} />
        <Line points={fit(140, 836, 6, X, Y)} color={C.supply} dashed={v > 0} opacity={v > 0 ? 0.55 : 1} />
        <Text x={166} y={1020} anchor="end" color={C.supply}>
          S1
        </Text>
        {v > 0 && <Line points={fit(140 + shift, 836, 6, X, Y)} color={C.supply} />}
        {v > 25 && (
          <Text x={179} y={836 + 6 * (179 - 140 - shift) - 50} color={C.supply}>
            S2
          </Text>
        )}
        {v > 4 && <Line points={[[140, 836], [140 + shift, 836]]} color={C.muted} dashed width={2} />}
        {v > 60 && (
          <Text x={140 + shift / 2} y={850} anchor="middle">
            unsold
          </Text>
        )}
        <Guide x={q} y={p} />
        <Dot x={140} y={836} label="E1" dx={-24} dy={-6} />
        {v > 0 && <Dot x={q} y={p} color={C.supply} label={v > 25 ? 'E2' : undefined} dx={-6} dy={22} />}
      </Plot>
    </DiagramCard>
  )
}

// ---------- Lesson 4 ----------

export function PriceReaction() {
  const [id, setId] = useState('apple')
  const [dp, setDp] = useState(10)
  const b = brand(id)
  const dq = b.ped * dp
  const size = Math.abs(b.ped)
  const elastic = size > 1
  const color = elastic ? C.supply : C.demand
  const X = [65, 135]
  const Y = [70, 130]
  return (
    <DiagramCard
      title="Change the price. How far do sales move?"
      source={SOURCE}
      controls={
        <div>
          <Seg options={brandOptions} value={id} onChange={setId} />
          <Slider label="Price change" value={dp} min={-20} max={20} onChange={setDp} fmt={(v: number) => signed(v, 0)} />
          <Say>
            {dp === 0 ? (
              `Move the slider to change ${possessive(b.name)} price.`
            ) : (
              <>
                PED {plain(b.ped)} × {signed(dp, 0)} = <b>{signed(dq)}</b> sales. {possessive(b.name)} buyers react by <b>{elastic ? 'more' : 'less'}</b> than the price change, so demand is <b>{elastic ? 'elastic' : 'inelastic'}</b>.
              </>
            )}
          </Say>
        </div>
      }
    >
      <Plot xMin={X[0]} xMax={X[1]} yMin={Y[0]} yMax={Y[1]} xTicks={[70, 85, 100, 115, 130]} yTicks={[70, 85, 100, 115, 130]} xLabel="Quantity (starts at 100)" yLabel="Price (starts at 100)" title={`${b.name} demand curve. A ${signed(dp, 0)} price change moves quantity by ${signed(dq)}.`}>
        <Line points={fit(100, 100, -1 / size, X, Y)} color={color} />
        {dp !== 0 && <Line points={[[100, 100], [100, 100 + dp], [100 + dq, 100 + dp]]} color={C.muted} dashed width={2} />}
        <Dot x={100} y={100} color={C.muted} label="start" />
        {dp !== 0 && <Dot x={100 + dq} y={100 + dp} color={color} label={signed(dq)} dx={10} dy={dp > 0 ? -6 : 16} />}
      </Plot>
    </DiagramCard>
  )
}

// ---------- Lesson 5 ----------

const FEEDBACK = {
  empty: () => 'Type a number first.',
  correct: (a: number, b: number) => `Correct. ${signed(mid(a, b))}, the same as slide 9.`,
  sign: () => 'Right size, wrong sign. The number went down, so the change is negative.',
  ordinary: (a: number, b: number) => `Close. You divided by the old number. Midpoint divides by the average, ${(a + b) / 2}.`,
  fraction: () => 'Nearly. Multiply by 100 to turn it into a percentage.',
  wrong: (a: number, b: number) => `Not yet. Start with ${b} − ${a}, then divide by the average of the two numbers.`,
}

function RebuildRow({ b }: { b: Brand }) {
  const id = useId()
  const rows = [
    { key: 'p', what: 'Price', from: b.p1!, to: b.p2 },
    { key: 'q', what: 'Quantity', from: b.q1, to: b.q2 },
  ]
  const [text, setText] = useState<Record<string, string>>({})
  const [checked, setChecked] = useState<Record<string, string> | null>(null)
  const [steps, setSteps] = useState(false)
  return (
    <form
      className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
      onSubmit={(e) => {
        e.preventDefault()
        setChecked({ ...text })
      }}
    >
      <div className="font-bold">{b.name}</div>
      <p className="!my-1 text-sm">
        Price {usd(b.p1!)} → {usd(b.p2)}. Units {b.q1}m → {b.q2}m.
      </p>
      {rows.map((r) => {
        const res = checked ? checkMidpoint(checked[r.key] ?? '', r.from, r.to) : null
        return (
          <div key={r.key} className="mt-3">
            <label htmlFor={`${id}${r.key}`} className="mb-1 block text-sm font-medium">
              % change in {r.what.toLowerCase()} (midpoint)
            </label>
            <input id={`${id}${r.key}`} className="input font-mono" autoComplete="off" placeholder="e.g. −4.3" value={text[r.key] ?? ''} onChange={(e) => setText({ ...text, [r.key]: e.target.value })} />
            <p aria-live="polite" className={`!my-1 text-sm ${res === 'correct' ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
              {res && FEEDBACK[res](r.from, r.to)}
            </p>
          </div>
        )
      })}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="submit" className="btn-primary">
          Check {b.name}
        </button>
        <button type="button" className="btn-ghost" aria-expanded={steps} onClick={() => setSteps(!steps)}>
          {steps ? 'Hide the steps' : 'Show the steps'}
        </button>
      </div>
      {steps &&
        rows.map((r) => (
          <p key={r.key} className="!mb-0 mt-3 text-sm">
            <b>{r.what}:</b> {r.to} − {r.from} = −{r.from - r.to}. Average = ({r.from} + {r.to}) ÷ 2 = {(r.from + r.to) / 2}. −{r.from - r.to} ÷ {(r.from + r.to) / 2} × 100 = <b>{signed(mid(r.from, r.to))}</b>
          </p>
        ))}
    </form>
  )
}

export function MidpointRebuild() {
  return (
    <section className="card my-6 p-4 sm:p-5" aria-label="Rebuild the slide 9 table">
      <div className="text-sm font-bold">Your turn: rebuild the slide 9 table</div>
      <p className="!my-2 text-[15px]">Work out each answer to one decimal place. Use a calculator, and include the minus sign.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <RebuildRow b={brand('samsung')} />
        <RebuildRow b={brand('xiaomi')} />
      </div>
    </section>
  )
}

// ---------- Lesson 6 ----------

export function DemandSplit() {
  const [id, setId] = useState('apple')
  const [step, setStep] = useState(0)
  const b = brand(id)
  const p1 = b.p1!
  const { dp, observed, priceOnly, shift } = split(b)
  // Where the price cut alone would have taken sales, drawn from the ordinary change so the dot sits on the Q1 curve.
  const only = b.q1 * (1 + (b.ped * pct(p1, b.p2)) / 100)
  const slope = (b.p2 - p1) / (only - b.q1)
  const cut = p1 - b.p2
  const X = [b.q2 - 3, b.q1 + 4]
  const Y = [b.p2 - cut * 2.2, p1 + cut * 2.2]
  const text = [
    <>
      <b>Start.</b> In Quarter 1, {b.name} sold {b.q1}m phones at {usd(p1)}.
    </>,
    <>
      <b>Step 1: the price cut alone.</b> {plain(b.ped)} × {signed(dp)} = {signed(priceOnly)}. Sales should have reached about {only.toFixed(1)}m. This is a movement along the curve.
    </>,
    <>
      <b>Step 2: what really happened.</b> Sales were {b.q2}m, a change of {signed(observed)}. That point is not on the old curve, so the curve itself shifted left.
    </>,
    <>
      <b>Step 3: measure the shift.</b> {signed(observed)} − ({signed(priceOnly)}) = <b>{signed(shift, 1, ' points')}</b>. This is the last column of slide 9.
    </>,
  ][step]
  return (
    <DiagramCard
      title="Pull the two effects apart"
      source={SOURCE}
      controls={
        <div>
          <Seg
            options={['apple', 'samsung', 'xiaomi'].map((x): [string, string] => [x, brand(x).name])}
            value={id}
            onChange={(v: string) => {
              setId(v)
              setStep(0)
            }}
          />
          <Say>{text}</Say>
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
              Back
            </button>
            <button type="button" className="btn-soft" disabled={step === 3} onClick={() => setStep(step + 1)}>
              Next step
            </button>
          </div>
        </div>
      }
    >
      <Plot xMin={X[0]} xMax={X[1]} yMin={Y[0]} yMax={Y[1]} xTicks={[b.q2, b.q1]} yTicks={[b.p2, p1]} yFmt={usd} xLabel="Quantity (millions)" yLabel="Price" title={`${b.name} demand curve, step ${step + 1} of 4`}>
        <Line points={fit(b.q1, p1, slope, X, Y)} color={C.demand} dashed={step >= 2} opacity={step >= 2 ? 0.5 : 1} />
        {step >= 2 && <Line points={fit(b.q2, b.p2, slope, X, Y)} color={C.supply} />}
        {step >= 2 && <Line points={[[only, b.p2], [b.q2, b.p2]]} color={C.muted} dashed width={2} />}
        {step >= 2 && (
          <Text x={(only + b.q2) / 2} y={b.p2 - cut * 0.45} anchor="middle">
            demand shift
          </Text>
        )}
        <Dot x={b.q1} y={p1} color={C.demand} label="Q1" />
        {step >= 1 && <Dot x={only} y={b.p2} color={C.muted} label="cut alone" dx={-30} dy={step >= 2 ? -12 : 20} />}
        {step >= 2 && <Dot x={b.q2} y={b.p2} color={C.supply} label="Q2" dx={-26} dy={18} />}
      </Plot>
    </DiagramCard>
  )
}

// ---------- Lesson 7 ----------

export function PricingManager() {
  const [id, setId] = useState('apple')
  const [match, setMatch] = useState<'no' | 'yes'>('no')
  const [dp, setDp] = useState(-4)
  const b = brand(id)
  const copied = match === 'yes'
  const dq = copied ? 0 : b.ped * dp
  const rev = revenueChange(dp, dq)
  const inelastic = b.ped > -1
  const verdict = inelastic
    ? dp < 0
      ? 'Few new buyers arrive, so the cut costs money. Differentiate instead.'
      : 'Few buyers leave, so each phone earns more. But a $400 rival makes big rises risky.'
    : dp < 0
      ? rev > 0
        ? 'Enough new buyers arrive to pay for the cut, as long as rivals stay still.'
        : 'The cut is so big that the extra buyers no longer pay for it.'
      : 'Too many buyers leave, so a price rise backfires.'
  return (
    <DiagramCard
      title="You are the pricing manager"
      source={SOURCE}
      controls={
        <div>
          <Say>
            {dp === 0 ? (
              'Change the price to see what happens.'
            ) : copied ? (
              <>
                If rivals make the same change, buyers have little reason to switch. In this simple model nobody gains or loses customers, so revenue just follows price: <b>{signed(rev)}</b>.{dp < 0 && ' That is a price war.'}
              </>
            ) : Math.abs(rev) < 0.05 ? (
              'The two effects cancel out almost exactly at this price.'
            ) : (
              <>
                {possessive(b.name)} demand is {inelastic ? 'inelastic' : 'elastic'}. Revenue {rev > 0 ? 'rises' : 'falls'} by <b>{Math.abs(rev).toFixed(1)}%</b>. {verdict}
              </>
            )}
          </Say>
        </div>
      }
    >
      <Seg options={brandOptions} value={id} onChange={setId} />
      <Slider label="Your price change" value={dp} min={-15} max={15} onChange={setDp} fmt={(v: number) => signed(v, 0)} />
      <Seg
        options={[
          ['no', 'Rivals do nothing'],
          ['yes', 'Rivals copy you'],
        ]}
        value={match}
        onChange={setMatch}
      />
      <div className="mt-4 grid gap-2">
        {(
          [
            ['Price', dp],
            ['Phones sold', dq],
            ['Revenue', rev],
          ] as const
        ).map(([label, v]) => (
          <div key={label} className="grid grid-cols-[5.5rem_1fr_4rem] items-center gap-2 text-sm">
            <span className="font-medium">{label}</span>
            <span className="glass-well relative h-4 rounded">
              <span className="absolute inset-y-0 left-1/2 w-px bg-slate-400" />
              <span className={`absolute inset-y-0 rounded-sm ${v < 0 ? 'right-1/2' : 'left-1/2'} ${label === 'Revenue' ? (v < 0 ? 'bg-rose-600' : 'bg-emerald-600') : 'bg-accent-600'}`} style={{ width: `${Math.min(50, (Math.abs(v) / 24) * 50)}%` }} />
            </span>
            <b className="text-right font-mono tabular-nums">{signed(v)}</b>
          </div>
        ))}
      </div>
    </DiagramCard>
  )
}

/** Extra: revenue at every price change for two brands, so the total revenue test can be seen as a picture. */
export function RevenueCurves() {
  const [dp, setDp] = useState(-5)
  const at = (id: string, x: number) => revenueChange(x, brand(id).ped * x)
  return (
    <DiagramCard
      title="Same price change, two different results"
      source="Extra, worked out from the case PEDs"
      controls={
        <div>
          <Slider label="Price change" value={dp} min={-15} max={15} onChange={setDp} fmt={(v: number) => signed(v, 0)} />
          <Say>
            If rivals do nothing, a {signed(dp, 0)} price change moves Apple’s revenue by <b>{signed(at('apple', dp))}</b> and Other brands’ by <b>{signed(at('other', dp))}</b>. Inelastic revenue follows the price. Elastic revenue goes the other way, until a cut gets very big.
          </Say>
        </div>
      }
    >
      <Plot xMin={-15} xMax={15} yMin={-12} yMax={10} xTicks={[-15, -10, -5, 0, 5, 10, 15]} yTicks={[-10, -5, 0, 5, 10]} xFmt={(v: number) => signed(v, 0)} yFmt={(v: number) => signed(v, 0)} xLabel="Price change" yLabel="Revenue change" title={`Revenue change for Apple and Other brands at a ${signed(dp, 0)} price change`}>
        <Line points={[[-15, 0], [15, 0]]} color={C.axis} width={1.5} />
        <Line points={[[0, -12], [0, 10]]} color={C.axis} width={1.5} />
        <Curve fn={(x: number) => at('apple', x)} from={-15} to={15} color={C.demand} />
        <Curve fn={(x: number) => at('other', x)} from={-15} to={15} color={C.supply} />
        <Text x={14.5} y={8.6} anchor="end" color={C.demand}>
          Apple (0.4)
        </Text>
        <Text x={7} y={-8} anchor="end" color={C.supply}>
          Other brands (1.5)
        </Text>
        <Dot x={dp} y={at('apple', dp)} color={C.demand} />
        <Dot x={dp} y={at('other', dp)} color={C.supply} />
      </Plot>
    </DiagramCard>
  )
}

// ---------- Lesson 8 ----------

const ECONOMY = {
  boom: { luxury: 2, budget: 0.7, text: 'People feel richer and trade up. Demand for luxury phones shifts right strongly. The slides say little about budget demand in a boom. It is drawn here with a small shift.' },
  recession: { luxury: -2, budget: 0.24, text: 'People trade down. Luxury demand shifts left sharply. Budget demand may hold up, because some luxury buyers move down to it.' },
}

export function IncomeShift() {
  const [k, setK] = useState<keyof typeof ECONOMY>('boom')
  const s = ECONOMY[k]
  const one = (name: string, by: number) => (
    <figure className="!m-0 min-w-0">
      <figcaption className="text-sm font-semibold">{name}</figcaption>
      <Plot width={300} height={240} xMax={11} yMax={10} xLabel="Quantity" yLabel="Price" title={`${name}: demand shifts ${by > 0 ? 'right' : 'left'}`}>
        <Line points={[[2, 9], [8, 1]]} color={C.demand} dashed opacity={0.5} />
        <Line points={[[2 + by, 9], [8 + by, 1]]} color={C.supply} />
        <Area x1={5} x2={5 + by} y1={4.8} y2={5.2} color={C.supply} opacity={0.5} />
      </Plot>
    </figure>
  )
  return (
    <DiagramCard
      title="A boom and a recession"
      source={SOURCE}
      caption="The lines are a sketch of direction, not measured data. Dashed is before, solid is after."
      controls={
        <div>
          <Seg
            options={[
              ['boom', 'Boom: incomes rise'],
              ['recession', 'Recession: incomes fall'],
            ]}
            value={k}
            onChange={setK}
          />
          <Say>{s.text}</Say>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {one('Luxury phones', s.luxury)}
        {one('Budget phones', s.budget)}
      </div>
    </DiagramCard>
  )
}
