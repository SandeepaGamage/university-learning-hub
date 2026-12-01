import { useState } from 'react'
import { Shell } from '../games'

const STAGES = [
  {
    name: 'Forming',
    tag: 'orientation',
    color: '#475569',
    feel: 'Polite, unsure, a bit anxious. “Who are we? Why am I here?”',
    do: 'Get to know each other, understand the task, agree on how you will contact each other.',
    stuck: 'High turnover of members, infrequent meetings, or no leadership and direction.',
  },
  {
    name: 'Storming',
    tag: 'friction',
    color: '#b45309',
    feel: 'Differences appear: arguments about ideas, roles, work standards.',
    do: 'Agree on expectations of behaviour and work standards, how to resolve differences, support for members, and who the team leader is.',
    stuck: 'A conflict-averse leader, too many unaddressed “hot-button” issues, or members who cannot talk through conflict.',
  },
  {
    name: 'Norming',
    tag: 'fitting in',
    color: '#0d9488',
    feel: 'People start to collaborate, resolve issues and set team rules.',
    do: 'Take responsibility, commit to goals and processes, accept members as they are, trust each other.',
    stuck: 'Bad norming: members avoid raising issues, talk about people instead of to them, the leader ignores problems, no cooperation.',
  },
  {
    name: 'Performing',
    tag: 'getting things done',
    color: '#0f766e',
    feel: 'Confident and productive. Work gets done efficiently and effectively.',
    do: 'Work together towards goals, using what was learned in earlier stages.',
    stuck: 'A big change (new member, new task) can send the team back to an earlier stage.',
  },
  {
    name: 'Adjourning',
    tag: 'the ending',
    color: '#4f46e5',
    feel: 'The project is complete; mixed feelings of pride and loss.',
    do: 'Finish the project, disband, and reflect on what went well and what to improve.',
    stuck: '(Not a “stuck” stage: skipping reflection is the usual mistake.)',
  },
]

export function TuckmanRing() {
  const [i, setI] = useState(0)
  const s = STAGES[i]
  const cx = 110
  const cy = 110
  return (
    <Shell title="Tuckman’s team lifecycle (click a stage)" source="Lecture: Week 2 Video 2 (Tuckman, 1965)" extra={false}>
      <div className="grid items-center gap-4 sm:grid-cols-[220px_1fr]">
        <svg viewBox="0 0 220 220" className="mx-auto w-56" role="img" aria-label="Cycle of five team stages">
          {STAGES.map((st, k) => {
            const a0 = (k / 5) * 2 * Math.PI - Math.PI / 2
            const a1 = ((k + 1) / 5) * 2 * Math.PI - Math.PI / 2 - 0.04
            const R = 100
            const r = 52
            const p = (a, rad) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)]
            const [x0, y0] = p(a0, R)
            const [x1, y1] = p(a1, R)
            const [x2, y2] = p(a1, r)
            const [x3, y3] = p(a0, r)
            const mid = (a0 + a1) / 2
            const [tx, ty] = p(mid, 77)
            return (
              <g key={st.name} onClick={() => setI(k)} className="cursor-pointer" role="button" aria-label={st.name}>
                <path d={`M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r} ${r} 0 0 0 ${x3} ${y3}Z`} fill={st.color} opacity={i === k ? 1 : 0.55} stroke="white" strokeWidth="2" />
                <text x={tx} y={ty + 6} textAnchor="middle" className="pointer-events-none fill-white text-[18px] font-extrabold">
                  {k + 1}
                </text>
              </g>
            )
          })}
        </svg>
        <div key={i} className="animate-fadeUp text-[15px] leading-7">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {STAGES.map((st, k) => (
              <button key={st.name} onClick={() => setI(k)} className={`rounded-md px-2 py-1 text-xs font-bold ${i === k ? 'text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`} style={i === k ? { background: st.color } : undefined}>
                {k + 1}. {st.name}
              </button>
            ))}
          </div>
          <div className="text-lg font-extrabold">
            {i + 1}. {s.name} <span className="text-sm font-semibold text-slate-500">: {s.tag}</span>
          </div>
          <p>
            <strong>What it feels like:</strong> {s.feel}
          </p>
          <p>
            <strong>What the team should do:</strong> {s.do}
          </p>
          <p>
            <strong>Why teams get stuck here:</strong> {s.stuck}
          </p>
        </div>
      </div>
    </Shell>
  )
}

const SOURCES = [
  {
    name: 'A 2023 peer-reviewed article in a business journal (found in Business Source Premier) on remote-team communication',
    model: { Currency: 2, Relevance: 2, Authority: 2, Accuracy: 2, Purpose: 2 },
    note: 'Recent, scholarly, written by credentialled researchers with citations, and its purpose is to inform. A strong academic source.',
  },
  {
    name: 'A 2012 blog post by an anonymous author titled “10 secrets of great teams”, full of adverts for a coaching course',
    model: { Currency: 0, Relevance: 1, Authority: 0, Accuracy: 0, Purpose: 0 },
    note: 'Old, no named author or credentials, no references to verify claims, and it is selling something. Avoid it for academic work.',
  },
  {
    name: 'A 2024 Australian Bureau of Statistics (.gov.au) web page with workforce statistics',
    model: { Currency: 2, Relevance: 1, Authority: 2, Accuracy: 2, Purpose: 2 },
    note: 'Current, official and verifiable. Relevance depends on your question: statistics alone may answer only one aspect.',
  },
]
const CRIT = {
  Currency: 'Is it recent enough? Has it been updated?',
  Relevance: 'Does it answer MY research question? Scholarly or popular?',
  Authority: 'Who wrote it? Are they an expert? Do they cite sources?',
  Accuracy: 'Can facts be verified elsewhere? Any errors?',
  Purpose: 'Why does it exist: to inform, sell, persuade, entertain? Is it biased?',
}

export function CraapEvaluator() {
  const [k, setK] = useState(0)
  const [r, setR] = useState({})
  const [show, setShow] = useState(false)
  const src = SOURCES[k]
  const total = Object.values(r).reduce((a, b) => a + b, 0)
  const all = Object.keys(CRIT).every((c) => r[c] !== undefined)
  return (
    <Shell title="Try it: apply the CRAAP test to a source" source="Extra activity (CRAAP test from Week 2 Video 4)" intro="Choose a source, rate it on each criterion, then compare with the suggested rating.">
      <select
        className="input"
        value={k}
        onChange={(e) => {
          setK(+e.target.value)
          setR({})
          setShow(false)
        }}
      >
        {SOURCES.map((s, i) => (
          <option key={i} value={i}>
            Source {i + 1}: {s.name.slice(0, 70)}…
          </option>
        ))}
      </select>
      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[15px] dark:bg-slate-800/60">{src.name}</p>
      <div className="mt-3 space-y-2">
        {Object.entries(CRIT).map(([c, q]) => (
          <div key={c} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
            <div className="min-w-[180px] flex-1 text-sm">
              <strong>{c}</strong>
              <span className="block text-xs text-slate-500">{q}</span>
            </div>
            {['Poor', 'OK', 'Good'].map((lab, v) => (
              <button
                key={lab}
                onClick={() => setR((x) => ({ ...x, [c]: v }))}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${r[c] === v ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800'} ${show && src.model[c] === v ? 'ring-2 ring-emerald-500' : ''}`}
              >
                {lab}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button className="btn-soft" disabled={!all} onClick={() => setShow(true)}>
          Compare with suggested rating
        </button>
        {all && (
          <span className="text-sm">
            Your score: <strong>{total} / 10</strong>
          </span>
        )}
      </div>
      {show && (
        <p className="animate-fadeUp mt-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm dark:border-emerald-800 dark:bg-emerald-950/40">
          <strong>Suggested ratings are ringed in green.</strong> {src.note}
        </p>
      )}
    </Shell>
  )
}

const DOCS = [
  'teamwork communication students',
  'teamwork conflict workplace',
  'group work communication university',
  'team communication conflict',
  'communication skills employers',
  'group conflict resolution',
  'effective team communication',
  'leadership teamwork',
]

export function SearchOperators() {
  const [mode, setMode] = useState('and')
  const has = (d, w) => d.split(' ').includes(w)
  const modes = {
    and: { label: 'teamwork AND communication', fn: (d) => has(d, 'teamwork') && has(d, 'communication'), note: 'AND narrows the search: results must contain BOTH words. Use it to combine DIFFERENT ideas.' },
    or: { label: 'teamwork OR “group work”', fn: (d) => has(d, 'teamwork') || d.includes('group work'), note: 'OR broadens the search: results can contain EITHER word. Use it for SIMILAR words (synonyms).' },
    phrase: { label: '“team communication”', fn: (d) => d.includes('team communication'), note: 'Quotation marks search for the exact phrase, words together and in that order.' },
  }
  const m = modes[mode]
  const hits = DOCS.filter(m.fn)
  return (
    <Shell title="Try it: how search operators change your results" source="Extra activity (operators from Week 2 Video 4)" intro="Eight imaginary article titles. Pick a search and see which ones it finds.">
      <div className="flex flex-wrap gap-2">
        {Object.entries(modes).map(([k, v]) => (
          <button key={k} onClick={() => setMode(k)} className={`rounded-lg px-3 py-1.5 font-mono text-sm ${mode === k ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
            {v.label}
          </button>
        ))}
      </div>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {DOCS.map((d) => {
          const hit = m.fn(d)
          return (
            <li key={d} className={`rounded-lg px-3 py-1.5 text-sm transition ${hit ? 'bg-emerald-100 font-semibold text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100' : 'bg-slate-50 text-slate-400 dark:bg-slate-800/50'}`}>
              {hit ? '✓ ' : ''}
              {d}
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-[15px]">
        <strong>{hits.length} result{hits.length === 1 ? '' : 's'}.</strong> {m.note}
      </p>
    </Shell>
  )
}
