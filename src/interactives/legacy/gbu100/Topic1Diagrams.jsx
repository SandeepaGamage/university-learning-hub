import { useState } from 'react'
import { Shell } from '../games'

const T = 'fill-slate-700 dark:fill-slate-200'

function Box({ x, y, w = 110, h = 44, label, sub, tone = 'brand', on = true }) {
  const fills = {
    brand: 'fill-brand-100 stroke-brand-600 dark:fill-brand-900/60 dark:stroke-brand-400',
    amber: 'fill-amber-100 stroke-amber-600 dark:fill-amber-900/50 dark:stroke-amber-400',
    rose: 'fill-rose-100 stroke-rose-600 dark:fill-rose-900/50 dark:stroke-rose-400',
    sky: 'fill-sky-100 stroke-sky-600 dark:fill-sky-900/50 dark:stroke-sky-400',
    slate: 'fill-slate-100 stroke-slate-500 dark:fill-slate-800 dark:stroke-slate-500',
  }
  return (
    <g style={{ opacity: on ? 1 : 0.25, transition: 'opacity .3s' }}>
      <rect x={x} y={y} width={w} height={h} rx="10" strokeWidth="2" className={fills[tone]} />
      <text x={x + w / 2} y={y + (sub ? h / 2 - 3 : h / 2 + 5)} textAnchor="middle" className={`${T} text-[13px] font-semibold`}>
        {label}
      </text>
      {sub && (
        <text x={x + w / 2} y={y + h / 2 + 13} textAnchor="middle" className="fill-slate-500 text-[10.5px] dark:fill-slate-400">
          {sub}
        </text>
      )}
    </g>
  )
}

function Arrow({ x1, y1, x2, y2, on = true, dashed }) {
  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      strokeWidth="2"
      markerEnd="url(#arr)"
      strokeDasharray={dashed ? '5 4' : undefined}
      className="stroke-slate-500 dark:stroke-slate-400"
      style={{ opacity: on ? 1 : 0.2, transition: 'opacity .3s' }}
    />
  )
}

function Defs() {
  return (
    <defs>
      <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0 10 5 0 10z" className="fill-slate-500 dark:fill-slate-400" />
      </marker>
    </defs>
  )
}

const MODELS = [
  {
    id: 'transmission',
    label: 'Transmission (Shannon-Weaver)',
    steps: [
      'The SENDER (information source) has an idea and ENCODES it into a message.',
      'The message travels one way through a CHANNEL (e.g. a phone line, an email).',
      'NOISE (anything that interferes) can distort the signal on the way.',
      'The RECEIVER DECODES the message. Feedback was only added to this model later.',
    ],
    draw: (s) => (
      <>
        <Box x={10} y={60} label="Sender" sub="encodes" on={s >= 0} />
        <Box x={175} y={60} label="Channel" sub="carries message" tone="sky" on={s >= 1} />
        <Box x={340} y={60} label="Receiver" sub="decodes" on={s >= 3} />
        <Arrow x1={122} y1={82} x2={172} y2={82} on={s >= 1} />
        <Arrow x1={287} y1={82} x2={337} y2={82} on={s >= 3} />
        <Box x={175} y={150} label="Noise" sub="interference" tone="rose" on={s >= 2} />
        <Arrow x1={230} y1={150} x2={230} y2={107} on={s >= 2} />
        <text x={230} y={30} textAnchor="middle" className={`${T} text-[12px]`}>
          One direction only →
        </text>
      </>
    ),
  },
  {
    id: 'smcr',
    label: "Berlo's S-M-C-R",
    steps: [
      'SOURCE: the sender. Their communication skills, attitudes, knowledge, social system and culture all shape the message.',
      'MESSAGE: content, elements, treatment, structure and code (e.g. language).',
      'CHANNEL: the five senses: hearing, seeing, touching, smelling, tasting.',
      'RECEIVER: has the same five factors as the source. Communication works best when source and receiver are similar.',
    ],
    draw: (s) => (
      <>
        <Box x={5} y={40} w={100} label="Source" sub="skills, attitudes…" on={s >= 0} />
        <Box x={125} y={40} w={100} label="Message" sub="content, code…" tone="amber" on={s >= 1} />
        <Box x={245} y={40} w={100} label="Channel" sub="5 senses" tone="sky" on={s >= 2} />
        <Box x={365} y={40} w={100} label="Receiver" sub="skills, attitudes…" on={s >= 3} />
        <Arrow x1={105} y1={62} x2={122} y2={62} on={s >= 1} />
        <Arrow x1={225} y1={62} x2={242} y2={62} on={s >= 2} />
        <Arrow x1={345} y1={62} x2={362} y2={62} on={s >= 3} />
        <text x={235} y={130} textAnchor="middle" className={`${T} text-[12px]`}>
          Still linear (one way), but explains WHAT affects each element
        </text>
        <text x={235} y={150} textAnchor="middle" className="fill-slate-500 text-[11px] dark:fill-slate-400">
          Source and Receiver share: skills · attitudes · knowledge · social system · culture
        </text>
      </>
    ),
  },
  {
    id: 'interaction',
    label: 'Interaction (Osgood-Schramm)',
    steps: [
      'Both people are SENDERS AND RECEIVERS. Each one encodes, interprets and decodes.',
      'Messages go back and forth in turns: one message, then FEEDBACK in reply.',
      'Each person has a FIELD OF EXPERIENCE (background, culture, knowledge). Understanding happens where these overlap.',
      'Physical and psychological CONTEXT (place, mood) also shape how messages are understood.',
    ],
    draw: (s) => (
      <>
        <circle cx={150} cy={95} r={80} strokeWidth="2" className="fill-brand-50 stroke-brand-400 dark:fill-brand-950/40 dark:stroke-brand-600" style={{ opacity: s >= 2 ? 1 : 0.25 }} />
        <circle cx={320} cy={95} r={80} strokeWidth="2" className="fill-amber-50 stroke-amber-400 dark:fill-amber-950/30 dark:stroke-amber-600" style={{ opacity: s >= 2 ? 0.8 : 0.25 }} />
        <text x={235} y={100} textAnchor="middle" className={`${T} text-[11px] font-semibold`} style={{ opacity: s >= 2 ? 1 : 0 }}>
          shared
        </text>
        <Box x={40} y={70} w={100} label="Person A" sub="encode/interpret/decode" on={s >= 0} />
        <Box x={330} y={70} w={100} label="Person B" sub="encode/interpret/decode" on={s >= 0} />
        <path d="M95 68 Q235 0 375 68" fill="none" strokeWidth="2" markerEnd="url(#arr)" className="stroke-slate-500 dark:stroke-slate-400" style={{ opacity: s >= 1 ? 1 : 0.2 }} />
        <path d="M375 118 Q235 190 95 118" fill="none" strokeWidth="2" markerEnd="url(#arr)" className="stroke-slate-500 dark:stroke-slate-400" style={{ opacity: s >= 1 ? 1 : 0.2 }} />
        <text x={235} y={28} textAnchor="middle" className={`${T} text-[11px]`}>
          message
        </text>
        <text x={235} y={176} textAnchor="middle" className={`${T} text-[11px]`}>
          feedback
        </text>
        <text x={235} y={196} textAnchor="middle" className="fill-slate-500 text-[11px] dark:fill-slate-400" style={{ opacity: s >= 3 ? 1 : 0 }}>
          …all inside a physical and psychological context
        </text>
      </>
    ),
  },
  {
    id: 'transaction',
    label: 'Transaction (Barnlund)',
    steps: [
      'Both people are COMMUNICATORS: they send and receive AT THE SAME TIME (e.g. you nod while someone is still talking).',
      'Together they CO-CREATE MEANING: meaning is built by both, not passed from one to the other.',
      'Social, relational and cultural CONTEXTS surround the whole process.',
      'Communication is dynamic, circular, complex, IRREVERSIBLE and involves the whole personality.',
    ],
    draw: (s) => (
      <>
        <rect x={20} y={15} width={430} height={175} rx="16" fill="none" strokeWidth="2" strokeDasharray="6 5" className="stroke-slate-400" style={{ opacity: s >= 2 ? 1 : 0.15 }} />
        <text x={235} y={35} textAnchor="middle" className="fill-slate-500 text-[11px] dark:fill-slate-400" style={{ opacity: s >= 2 ? 1 : 0 }}>
          social · relational · cultural · physical & psychological context
        </text>
        <Box x={40} y={80} w={110} label="Communicator" on={s >= 0} />
        <Box x={320} y={80} w={110} label="Communicator" on={s >= 0} />
        <Box x={180} y={75} w={110} h={54} label="Co-creation" sub="of meaning" tone="amber" on={s >= 1} />
        <Arrow x1={150} y1={95} x2={177} y2={95} on={s >= 0} />
        <Arrow x1={177} y1={112} x2={152} y2={112} on={s >= 0} />
        <Arrow x1={320} y1={95} x2={293} y2={95} on={s >= 0} />
        <Arrow x1={293} y1={112} x2={318} y2={112} on={s >= 0} />
        <text x={235} y={170} textAnchor="middle" className={`${T} text-[12px]`} style={{ opacity: s >= 3 ? 1 : 0 }}>
          Simultaneous · circular · irreversible
        </text>
      </>
    ),
  },
]

export function ModelExplorer() {
  const [m, setM] = useState(0)
  const [s, setS] = useState(0)
  const model = MODELS[m]
  return (
    <Shell title="Interactive: step through the communication models" source="Lecture: Week 1 Video 2 (diagrams redrawn)" extra={false} intro="Pick a model, then press Next to build it one piece at a time.">
      <div className="flex flex-wrap gap-2">
        {MODELS.map((mm, i) => (
          <button
            key={mm.id}
            onClick={() => {
              setM(i)
              setS(0)
            }}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${i === m ? 'bg-brand-600 text-white' : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700'}`}
          >
            {mm.label}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 470 205" className="mt-3 w-full max-w-xl" role="img" aria-label={`${model.label} diagram`}>
        <Defs />
        {model.draw(s)}
      </svg>
      <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[15px] dark:bg-slate-800/60">
        <span className="font-mono text-xs font-bold text-slate-400">
          Step {s + 1}/{model.steps.length}{' '}
        </span>
        {model.steps[s]}
      </div>
      <div className="mt-2 flex gap-2">
        <button className="btn-ghost" disabled={s === 0} onClick={() => setS(s - 1)}>
          Back
        </button>
        <button className="btn-soft" disabled={s === model.steps.length - 1} onClick={() => setS(s + 1)}>
          Next
        </button>
      </div>
    </Shell>
  )
}

export function PriestleyChart() {
  return (
    <Shell title="Priestley’s paradox (redrawn from the slide)" source="Lecture: Week 1 Video 1 (Eunson, 2017)" extra={false}>
      <svg viewBox="0 0 420 260" className="w-full max-w-lg" role="img" aria-label="Graph: as communications technology rises, theory says communication quality rises but in practice it falls">
        <Defs />
        <line x1="50" y1="220" x2="400" y2="220" strokeWidth="2" className="stroke-slate-500" markerEnd="url(#arr)" />
        <line x1="50" y1="220" x2="50" y2="15" strokeWidth="2" className="stroke-slate-500" markerEnd="url(#arr)" />
        <text x="225" y="250" textAnchor="middle" className={`${T} text-[12px]`}>
          Level of communications technology →
        </text>
        <text x="18" y="120" textAnchor="middle" transform="rotate(-90 18 120)" className={`${T} text-[12px]`}>
          Quality of communication →
        </text>
        <line x1="60" y1="190" x2="380" y2="40" strokeWidth="3" className="stroke-sky-500" />
        <line x1="60" y1="40" x2="380" y2="190" strokeWidth="3" className="stroke-rose-500" />
        <text x="300" y="58" className="fill-sky-600 text-[12px] font-semibold dark:fill-sky-300">
          Theory
        </text>
        <text x="245" y="72" className="fill-sky-600 text-[10.5px] dark:fill-sky-300">
          more technology = better
        </text>
        <text x="300" y="195" className="fill-rose-600 text-[12px] font-semibold dark:fill-rose-300">
          Practice
        </text>
        <text x="250" y="210" className="fill-rose-600 text-[10.5px] dark:fill-rose-300">
          more technology = worse
        </text>
        <text x="58" y="234" className="fill-slate-500 text-[10px]">
          Low
        </text>
        <text x="370" y="234" className="fill-slate-500 text-[10px]">
          High
        </text>
      </svg>
    </Shell>
  )
}

const QUADS = [
  { id: 'q1', label: 'Q1: Do first', sub: 'Urgent + important', cls: 'bg-amber-100 dark:bg-amber-900/40' },
  { id: 'q2', label: 'Q2: Make time for', sub: 'Not urgent + important', cls: 'bg-sky-100 dark:bg-sky-900/40' },
  { id: 'q3', label: 'Q3: Manage or delegate', sub: 'Urgent + not important', cls: 'bg-emerald-100 dark:bg-emerald-900/40' },
  { id: 'q4', label: 'Q4: Avoid', sub: 'Not urgent + not important', cls: 'bg-slate-200 dark:bg-slate-800' },
]

export function MatrixGrid() {
  const tips = {
    q1: 'Emergencies and things left to the last minute. Reduce time here: it is bad for your stress level!',
    q2: 'Planning, study, exercise, relationships. We often put these on hold to deal with Q1. Increase time here to stop tasks becoming urgent.',
    q3: 'Usually other people’s priorities (some calls, emails, interruptions). Manage them or delegate them.',
    q4: 'Time wasters and distractions. Avoid them until you have finished other tasks.',
  }
  const [sel, setSel] = useState('q2')
  return (
    <Shell title="The Urgent/Important matrix (click a box)" source="Lecture: Week 1 Video 4" extra={false}>
      <div className="grid grid-cols-[auto_1fr_1fr] gap-1.5 text-sm">
        <div />
        <div className="text-center text-xs font-bold uppercase text-slate-500">Urgent</div>
        <div className="text-center text-xs font-bold uppercase text-slate-500">Not urgent</div>
        <div className="flex items-center text-xs font-bold uppercase text-slate-500 [writing-mode:vertical-rl] rotate-180">Important</div>
        {QUADS.slice(0, 2).map((q) => (
          <button key={q.id} onClick={() => setSel(q.id)} className={`rounded-lg p-3 text-left ${q.cls} ${sel === q.id ? 'ring-2 ring-brand-500' : ''}`}>
            <div className="font-bold">{q.label}</div>
          </button>
        ))}
        <div className="flex items-center text-xs font-bold uppercase text-slate-500 [writing-mode:vertical-rl] rotate-180">Not important</div>
        {QUADS.slice(2).map((q) => (
          <button key={q.id} onClick={() => setSel(q.id)} className={`rounded-lg p-3 text-left ${q.cls} ${sel === q.id ? 'ring-2 ring-brand-500' : ''}`}>
            <div className="font-bold">{q.label}</div>
          </button>
        ))}
      </div>
      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[15px] dark:bg-slate-800/60">{tips[sel]}</p>
    </Shell>
  )
}

export { QUADS }
