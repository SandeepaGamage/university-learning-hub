// Interactive calculators and explorers for HRM200.
import { useState } from 'react'
import { DiagramCard, Seg, Slider, fmt2 } from '../Plot'

const pct = (v) => `${fmt2(v)}%`
const Row = ({ k, v, strong }) => (
  <div className={`flex justify-between gap-3 border-b border-slate-100 py-1.5 dark:border-slate-800 ${strong ? 'font-bold' : ''}`}>
    <span>{k}</span>
    <span className="font-mono">{v}</span>
  </div>
)
const NumIn = ({ label, value, onChange, step = 1 }) => (
  <label className="block py-1">
    <span className="text-sm font-medium">{label}</span>
    <input type="number" className="input mt-1" value={value} step={step} onChange={(e) => onChange(Number(e.target.value))} />
  </label>
)

/* ---------------- Week 2: demand vs supply reconciliation ---------------- */
export function WorkforceGap() {
  const [demand, setDemand] = useState(200)
  const [now, setNow] = useState(50)
  const [turn, setTurn] = useState(15)
  const [promo, setPromo] = useState(0)
  const leavers = Math.round((now * turn) / 100)
  const supply = now - leavers + promo
  const gap = demand - supply
  const status = gap > 0 ? 'shortage' : gap < 0 ? 'surplus' : 'balanced'
  const advice = {
    shortage: 'Shortage: recruit externally (job boards, agencies, skilled migration), train and promote existing staff, use contractors or casuals for peaks, and plan for the turnover you expect.',
    surplus: 'Surplus: freeze hiring, reduce hours, offer redeployment or retraining, allow natural attrition, phased retirement, and only as a last resort redundancy (following the law from Week 3).',
    balanced: 'Balanced: keep monitoring. Forecasts change, so review the plan regularly.',
  }[status]
  const max = Math.max(demand, now, supply, 1)
  const bar = (v, c) => <div className={`h-6 rounded-md ${c}`} style={{ width: `${Math.max(2, (v / max) * 100)}%` }} />
  return (
    <DiagramCard
      title="Supply–demand reconciliation (TalentAU style)"
      source="Extra study tool"
      caption="Demand forecast = how many people you will NEED. Internal supply forecast = how many of your current people you will still HAVE. The gap tells you which strategy from the lecture to use."
      controls={
        <div>
          <Slider label="Demand forecast (employees needed)" value={demand} min={10} max={300} onChange={setDemand} />
          <Slider label="Current employees" value={now} min={10} max={300} onChange={setNow} />
          <Slider label="Expected turnover over the period" value={turn} min={0} max={50} onChange={setTurn} fmt={pct} />
          <Slider label="Net internal transfers in (+) / out (−)" value={promo} min={-20} max={20} onChange={setPromo} />
        </div>
      }
    >
      <div className="space-y-2 text-sm">
        <div>Demand {bar(demand, 'bg-brand-600')}</div>
        <div>Current staff {bar(now, 'bg-slate-400')}</div>
        <div>Forecast internal supply {bar(supply, 'bg-emerald-500')}</div>
      </div>
      <div className="mt-3 text-sm">
        <Row k="Expected leavers (turnover)" v={`${now} × ${turn}% = ${leavers}`} />
        <Row k="Internal supply" v={`${now} − ${leavers} ${promo >= 0 ? '+' : '−'} ${Math.abs(promo)} = ${supply}`} />
        <Row k="Gap (demand − supply)" v={`${gap > 0 ? '+' : ''}${gap}`} strong />
      </div>
      <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${status === 'shortage' ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200' : status === 'surplus' ? 'bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200' : 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'}`}>{advice}</p>
    </DiagramCard>
  )
}

/* ---------------- Week 2: Markov analysis ---------------- */
const MK_JOBS = ['Team leaders', 'Senior staff', 'Junior staff']
const MK_MATRIX = [
  // stay, -> TL, -> Senior, -> Junior, exit  (probabilities for each starting job)
  [0.8, 0, 0, 0.2], // team leaders: 80% stay, 20% leave
  [0.1, 0.7, 0, 0.2], // seniors: 10% promoted to TL, 70% stay, 20% leave
  [0, 0.15, 0.6, 0.25], // juniors: 15% promoted to senior, 60% stay, 25% leave
]
export function MarkovDemo() {
  const [start, setStart] = useState([10, 40, 100])
  const end = [0, 1, 2].map((j) => start.reduce((s, n, i) => s + n * MK_MATRIX[i][j], 0))
  const exits = start.reduce((s, n, i) => s + n * MK_MATRIX[i][3], 0)
  return (
    <DiagramCard
      title="Markov analysis: where will our people be next year?"
      source="Extra example"
      caption="Each row of the transition table shows what usually happens to people starting in that job over one year (based on past records). Multiply today’s headcount by those probabilities to forecast next year’s internal supply."
      controls={
        <div>
          {MK_JOBS.map((j, i) => (
            <Slider key={j} label={`${j} today`} value={start[i]} min={0} max={200} onChange={(v) => setStart((s) => s.map((x, k) => (k === i ? v : x)))} />
          ))}
        </div>
      }
    >
      <div className="tbl-wrap !my-0">
        <table className="text-[13px]">
          <thead>
            <tr>
              <th>From ↓ / To →</th>
              {MK_JOBS.map((j) => (
                <th key={j} className="num">
                  {j}
                </th>
              ))}
              <th className="num">Leave</th>
            </tr>
          </thead>
          <tbody>
            {MK_MATRIX.map((r, i) => (
              <tr key={i}>
                <td className="font-semibold">{MK_JOBS[i]}</td>
                {r.map((p, k) => (
                  <td key={k} className="num">
                    {Math.round(p * 100)}%
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td>Forecast next year</td>
              {end.map((v, k) => (
                <td key={k} className="num">
                  {fmt2(v)}
                </td>
              ))}
              <td className="num">{fmt2(exits)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Example: Team leaders next year = {start[0]} × 80% (stay) + {start[1]} × 10% (promoted seniors) = <strong>{fmt2(end[0])}</strong>.
      </p>
    </DiagramCard>
  )
}

/* ---------------- Week 2: turnover rate ---------------- */
export function TurnoverCalc() {
  const [left, setLeft] = useState(18)
  const [startN, setStartN] = useState(110)
  const [endN, setEndN] = useState(130)
  const avg = (startN + endN) / 2
  const rate = avg ? (left / avg) * 100 : 0
  return (
    <DiagramCard
      title="Turnover rate (descriptive analytics)"
      source="Extra study tool"
      caption="Turnover rate answers the descriptive question ‘What happened?’. It does not explain WHY people left (that needs diagnostic analytics)."
      controls={
        <div>
          <NumIn label="Employees who left during the year" value={left} onChange={setLeft} />
          <NumIn label="Headcount at start of year" value={startN} onChange={setStartN} />
          <NumIn label="Headcount at end of year" value={endN} onChange={setEndN} />
        </div>
      }
    >
      <div className="formula">Turnover rate = Leavers ÷ Average headcount × 100</div>
      <Row k="Average headcount" v={`(${startN} + ${endN}) ÷ 2 = ${fmt2(avg)}`} />
      <Row k="Turnover rate" v={`${left} ÷ ${fmt2(avg)} × 100 = ${pct(rate)}`} strong />
    </DiagramCard>
  )
}

/* ---------------- Week 3: NES notice and redundancy ---------------- */
const noticeWeeks = (yrs) => (yrs <= 1 ? 1 : yrs <= 3 ? 2 : yrs <= 5 ? 3 : 4)
const redundancyWeeks = (yrs) => {
  const t = [0, 4, 6, 7, 8, 10, 11, 13, 14, 16]
  if (yrs < 1) return 0
  if (yrs >= 10) return 12
  return t[Math.floor(yrs)]
}
export function DismissalChecker() {
  const [size, setSize] = useState('large')
  const [months, setMonths] = useState(30)
  const [age, setAge] = useState(35)
  const [reason, setReason] = useState('performance')
  const [steps, setSteps] = useState({ told: true, respond: true, support: true, warned: false })
  const small = size === 'small'
  const minPeriod = small ? 12 : 6
  const eligible = months >= minPeriod
  const yrs = months / 12
  const fair = steps.told && steps.respond && steps.support && (reason !== 'performance' || steps.warned)
  let notice = noticeWeeks(yrs) + (age > 45 && yrs >= 2 ? 1 : 0)
  if (reason === 'misconduct') notice = 0
  const red = reason === 'redundancy' && !small ? redundancyWeeks(yrs) : 0
  let verdict
  if (!eligible) verdict = `Cannot usually bring an unfair dismissal claim: ${months} months is below the minimum employment period of ${minPeriod} months for this employer size. (General protections and unlawful termination claims are still possible.)`
  else if (reason === 'redundancy') verdict = 'If this is a GENUINE redundancy (job no longer needed, consultation followed, redeployment considered) it is a complete defence to unfair dismissal.'
  else if (reason === 'none') verdict = 'High risk: there is no valid reason related to capacity or conduct, so the FWC is likely to find the dismissal harsh, unjust or unreasonable.'
  else if (!fair) verdict = 'High risk: a valid reason exists, but procedural fairness steps are missing. The FWC can still find the dismissal unfair.'
  else verdict = 'Lower risk: valid reason plus a fair process. The FWC will still weigh the employee’s service history against the seriousness of the issue.'
  const toggle = (k) => setSteps((s) => ({ ...s, [k]: !s[k] }))
  return (
    <DiagramCard
      title="Termination risk checker"
      source="Extra study tool"
      caption="Built from the lecture rules (minimum employment period, valid reason, procedural fairness, serious misconduct, genuine redundancy, small-business exemption). The notice and redundancy week tables come from the Fair Work Ombudsman, not the slides. This is a study aid, not legal advice."
      controls={
        <div className="space-y-2">
          <div>
            <div className="mb-1 text-sm font-medium">Employer size</div>
            <Seg options={[['small', 'Fewer than 15 employees'], ['large', '15 or more']]} value={size} onChange={setSize} />
          </div>
          <Slider label="Length of continuous service" value={months} min={0} max={144} onChange={setMonths} fmt={(m) => `${m} months (${fmt2(m / 12)} yrs)`} />
          <Slider label="Employee age" value={age} min={18} max={70} onChange={setAge} />
          <div>
            <div className="mb-1 text-sm font-medium">Reason given</div>
            <Seg options={[['performance', 'Poor performance'], ['conduct', 'Misconduct'], ['misconduct', 'Serious misconduct'], ['redundancy', 'Redundancy'], ['none', 'No real reason']]} value={reason} onChange={setReason} />
          </div>
          <div className="text-sm">
            <div className="mb-1 font-medium">Procedural fairness steps followed</div>
            {[
              ['told', 'Told the specific allegations / issues'],
              ['respond', 'Given a genuine chance to respond'],
              ['support', 'Allowed a support person'],
              ['warned', 'Warned and given time to improve (performance)'],
            ].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 py-0.5">
                <input type="checkbox" checked={steps[k]} onChange={() => toggle(k)} className="accent-brand-600" /> {l}
              </label>
            ))}
          </div>
        </div>
      }
    >
      <div className="text-sm">
        <Row k="Minimum employment period" v={`${minPeriod} months`} />
        <Row k="Can claim unfair dismissal?" v={eligible ? 'Yes' : 'No'} />
        <Row k="NES notice (or pay in lieu)" v={reason === 'misconduct' ? 'None (instant dismissal)' : `${notice} week${notice > 1 ? 's' : ''}`} />
        <Row k="NES redundancy pay" v={reason !== 'redundancy' ? 'Not a redundancy' : small ? 'Exempt (small business)' : `${red} weeks’ pay`} />
      </div>
      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">{verdict}</p>
    </DiagramCard>
  )
}

/* ---------------- Week 4: Job Characteristics Model ---------------- */
export function JCMExplorer() {
  const [v, setV] = useState({ sv: 2, ti: 2, ts: 3, a: 2, f: 2 })
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }))
  const meaning = (v.sv + v.ti + v.ts) / 3
  const mps = meaning * v.a * v.f
  const level = mps >= 100 ? 'High' : mps >= 40 ? 'Medium' : 'Low'
  const presets = {
    'Assembly line (specialised)': { sv: 1, ti: 1, ts: 2, a: 1, f: 2 },
    'Enlarged job': { sv: 3, ti: 2, ts: 2, a: 1, f: 2 },
    'Enriched job': { sv: 4, ti: 4, ts: 4, a: 5, f: 4 },
    'Self-managed team member': { sv: 5, ti: 5, ts: 4, a: 5, f: 5 },
  }
  const Meter = ({ label, val, max }) => (
    <div className="py-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-mono">{fmt2(val)}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(val / max) * 100}%` }} />
      </div>
    </div>
  )
  return (
    <DiagramCard
      title="Job Characteristics Model explorer"
      source="Interactive diagram"
      caption="Move the five core job characteristics (from the lecture) and watch the three psychological states change. The ‘motivating potential score’ (MPS) is Hackman and Oldham’s formula: an extra, not in your slides. Notice that autonomy and feedback MULTIPLY: if either is near zero, motivation collapses."
      controls={
        <div>
          <Slider label="1. Skill variety" value={v.sv} min={1} max={5} onChange={set('sv')} />
          <Slider label="2. Task identity" value={v.ti} min={1} max={5} onChange={set('ti')} />
          <Slider label="3. Task significance" value={v.ts} min={1} max={5} onChange={set('ts')} />
          <Slider label="4. Autonomy" value={v.a} min={1} max={5} onChange={set('a')} />
          <Slider label="5. Feedback" value={v.f} min={1} max={5} onChange={set('f')} />
          <div className="mt-2 flex flex-wrap gap-1">
            {Object.entries(presets).map(([k, p]) => (
              <button key={k} type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setV(p)}>
                {k}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <Meter label="Meaningfulness of work (from 1 + 2 + 3)" val={meaning} max={5} />
      <Meter label="Responsibility for outcomes (from 4)" val={v.a} max={5} />
      <Meter label="Knowledge of results (from 5)" val={v.f} max={5} />
      <div className="formula !text-sm">MPS = ((SV + TI + TS) ÷ 3) × A × F = {fmt2(meaning)} × {v.a} × {v.f} = {fmt2(mps)}</div>
      <p className="text-sm">
        Motivating potential: <strong>{level}</strong> (max 125). Expected outcomes: {level === 'High' ? 'high internal motivation, high-quality performance, low absenteeism and turnover, high satisfaction.' : level === 'Medium' ? 'moderate motivation; enrich the weakest characteristic first.' : 'boredom, disengagement and higher absenteeism are likely, typical of highly specialised jobs.'}
      </p>
    </DiagramCard>
  )
}

/* ---------------- Week 5: recruitment metrics ---------------- */
export function RecruitMetrics() {
  const [cost, setCost] = useState(48000)
  const [hires, setHires] = useState(12)
  const [apps, setApps] = useState(400)
  const [short, setShort] = useState(40)
  const [opened, setOpened] = useState(0)
  const [filled, setFilled] = useState(35)
  return (
    <DiagramCard
      title="Recruitment effectiveness metrics"
      source="Extra study tool"
      caption="Cost per hire and time to fill measure efficiency. Yield ratio shows how well each stage filters candidates. Quality of hire (performance and retention of new starters) is measured later, after they start."
      controls={
        <div>
          <NumIn label="Total recruiting costs ($)" value={cost} onChange={setCost} step={100} />
          <NumIn label="Number of hires" value={hires} onChange={setHires} />
          <NumIn label="Applicants" value={apps} onChange={setApps} />
          <NumIn label="Applicants who passed screening" value={short} onChange={setShort} />
          <NumIn label="Day the job was opened" value={opened} onChange={setOpened} />
          <NumIn label="Day the offer was accepted" value={filled} onChange={setFilled} />
        </div>
      }
    >
      <div className="text-sm">
        <Row k="Cost per hire" v={`$${fmt2(cost)} ÷ ${hires} = $${hires ? fmt2(cost / hires) : '–'}`} strong />
        <Row k="Yield ratio (screening stage)" v={`${short} ÷ ${apps} × 100 = ${apps ? pct((short / apps) * 100) : '–'}`} strong />
        <Row k="Time to fill" v={`${filled} − ${opened} = ${filled - opened} days`} strong />
      </div>
    </DiagramCard>
  )
}

/* ---------------- Week 5: selection decision strategies ---------------- */
const CANDS = [
  { name: 'Ava', scores: [9, 4, 9] },
  { name: 'Ben', scores: [6, 7, 6] },
  { name: 'Chloe', scores: [8, 5, 5] },
]
const STAGES = ['Work sample', 'Structured interview', 'Aptitude test']
export function SelectionDecision() {
  const [mode, setMode] = useState('comp')
  const [cut, setCut] = useState(5)
  const res = CANDS.map((c) => {
    const total = c.scores.reduce((a, b) => a + b, 0)
    const failAt = c.scores.findIndex((s) => s < cut)
    return { ...c, total, failAt }
  })
  const winner = mode === 'comp' ? [...res].sort((a, b) => b.total - a.total)[0] : [...res].filter((r) => r.failAt === -1).sort((a, b) => b.total - a.total)[0]
  return (
    <DiagramCard
      title="Compensatory vs successive hurdles"
      source="Extra example"
      caption="Same three candidates, two decision rules. Compensatory: a high score in one area can make up for a low score elsewhere. Successive hurdles: fail any stage and you are out, no matter how good you are elsewhere."
      controls={
        <div className="space-y-3">
          <Seg options={[['comp', 'Compensatory'], ['hurdle', 'Successive hurdles']]} value={mode} onChange={setMode} />
          {mode === 'hurdle' && <Slider label="Pass mark at every stage (out of 10)" value={cut} min={3} max={8} onChange={setCut} />}
          <p className="text-sm">
            Selected: <strong>{winner ? winner.name : 'Nobody passes every hurdle'}</strong>
          </p>
        </div>
      }
    >
      <div className="tbl-wrap !my-0">
        <table className="text-[13px]">
          <thead>
            <tr>
              <th>Candidate</th>
              {STAGES.map((s) => (
                <th key={s} className="num">
                  {s}
                </th>
              ))}
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {res.map((r) => (
              <tr key={r.name} className={winner?.name === r.name ? 'bg-emerald-50 dark:bg-emerald-950/30' : ''}>
                <td className="font-semibold">{r.name}</td>
                {r.scores.map((s, k) => (
                  <td key={k} className={`num ${mode === 'hurdle' && s < cut ? 'text-rose-600 line-through dark:text-rose-400' : ''}`}>
                    {s}
                  </td>
                ))}
                <td className="num">{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DiagramCard>
  )
}
