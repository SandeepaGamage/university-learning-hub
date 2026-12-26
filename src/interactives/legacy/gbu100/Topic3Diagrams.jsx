import { useState } from 'react'
import { Shell } from '../games'

const BENNETT = [
  { name: 'Denial', slide: 'Has little experience of other cultures; can be aggressive to “the other”.', say: '“Culture doesn’t really matter. People are just people like us.”', group: 'eth' },
  { name: 'Defense / reversal', slide: '“Us vs them”. Defense: own culture seen as superior. Reversal: another culture seen as superior (“going native”).', say: '“Our way is obviously the right way.” (or, in reversal: “Their culture is so much better than ours.”)', group: 'eth' },
  { name: 'Minimisation', slide: 'Gets over denial and starts to see “universals” at a superficial level: “us and them”.', say: '“Deep down we are all the same, so I don’t need to change how I communicate.”', group: 'eth' },
  { name: 'Acceptance', slide: 'Accepts differences from another culture as equally human.', say: '“They do things differently, and that is just as valid as our way.”', group: 'rel' },
  { name: 'Adaptation', slide: 'Shares empathy with another culture; understands its perceptions and behaviour.', say: '“In this meeting I’ll be less direct, because that is more respectful here.”', group: 'rel' },
  { name: 'Integration', slide: 'Begins to define themselves as a combination of two or more cultures.', say: '“I’m comfortable moving between my family’s culture and Australian ways of doing things; both are part of who I am.”', group: 'rel' },
]

export function BennettStairs() {
  const [i, setI] = useState(0)
  const s = BENNETT[i]
  return (
    <Shell title="Bennett’s developmental model: climb the staircase" source="Lecture: Week 3 Video 1 (examples are extra)" extra={false}>
      <div className="flex items-end gap-1 pb-1">
        {BENNETT.map((b, k) => (
          <button
            key={b.name}
            onClick={() => setI(k)}
            style={{ height: 44 + k * 18 }}
            className={`flex min-w-0 flex-1 items-end justify-center rounded-t-lg px-0.5 pb-1.5 text-center text-[10px] font-bold leading-tight [overflow-wrap:anywhere] sm:px-1 sm:text-[11px] text-white transition ${b.group === 'eth' ? 'bg-amber-500' : 'bg-brand-600'} ${i === k ? 'ring-4 ring-slate-900/20 dark:ring-white/40' : 'opacity-70 hover:opacity-100'}`}
          >
            {k + 1}. {b.name}
          </button>
        ))}
      </div>
      <div className="mt-1 flex text-[11px] font-semibold text-slate-500">
        <span className="flex-1 text-amber-700 dark:text-amber-400">← Stages 1–3: own culture at the centre</span>
        <span className="flex-1 text-right text-brand-700 dark:text-brand-300">Stages 4–6: other cultures seen as equally valid →</span>
      </div>
      <div key={i} className="animate-fadeUp mt-3 rounded-xl bg-slate-50 px-4 py-3 text-[15px] leading-7 dark:bg-slate-800/60">
        <div className="font-extrabold">
          Stage {i + 1}: {s.name}
        </div>
        <p>
          <strong>From the slide:</strong> {s.slide}
        </p>
        <p>
          <strong>What someone at this stage might say (extra example):</strong> {s.say}
        </p>
      </div>
    </Shell>
  )
}

const HOF = [
  { dim: 'Power distance (PDI)', l: 'High power distance', r: 'Low power distance', pts: [['Philippines', 8], ['Japan', 58], ['Australia', 73], ['New Zealand', 88]], mean: 'How people react to differences in status and social power. High PDI: people accept a clear hierarchy and defer to the boss. Low PDI: people expect equality and may call the manager by their first name.' },
  { dim: 'Uncertainty avoidance (UAI)', l: 'High uncertainty avoidance', r: 'Low uncertainty avoidance', pts: [['Greece', 10], ['Japan', 36], ['Australia', 58], ['USA', 70], ['Singapore', 88]], mean: 'How comfortable people are with ambiguity. High UAI: people want rules, structure and clear plans. Low UAI: people are relaxed about uncertainty and change.' },
  { dim: 'Individualism vs collectivism (IDV)', l: 'Individualism', r: 'Collectivism', pts: [['USA', 10], ['Australia', 24], ['Japan', 55], ['Thailand', 76], ['Venezuela', 90]], mean: 'Whether people see themselves mainly as individuals (“I”) or as members of a group (“we”). Collectivist cultures value group harmony and teamwork; individualist cultures value personal achievement.' },
  { dim: 'Masculinity vs femininity (MAS)', l: 'Masculinity', r: 'Femininity', pts: [['Japan', 10], ['Australia', 25], ['USA', 40], ['Portugal', 75], ['Sweden', 90]], mean: 'Whether a culture emphasises winning, achievement and competition (masculine) or nurturing, caring and quality of life (feminine). It is about cultural values, not about individual men and women.' },
  { dim: 'Long-term vs short-term orientation (LTO)', l: 'Short-term thinking', r: 'Long-term thinking', pts: [['USA', 12], ['Australia', 26], ['Netherlands', 45], ['India', 78], ['Japan', 90]], mean: 'Whether people focus on long-term goals (saving, perseverance) or short-term results (quick wins, tradition, the present).' },
]

export function HofstedeScales() {
  const [i, setI] = useState(0)
  const [hl, setHl] = useState('Australia')
  const d = HOF[i]
  const countries = [...new Set(HOF.flatMap((h) => h.pts.map((p) => p[0])))]
  return (
    <Shell title="Hofstede’s dimensions: where countries sit (from the slide)" source="Lecture: Week 3 Video 1, slide 11 (positions are approximate)" extra={false}>
      <div className="flex flex-wrap gap-2">
        {HOF.map((h, k) => (
          <button key={h.dim} onClick={() => setI(k)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${i === k ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
            {h.dim}
          </button>
        ))}
      </div>
      <div className="mt-6 px-2">
        <div className="relative h-14">
          <div className="absolute left-0 right-0 top-9 h-1 rounded bg-gradient-to-r from-amber-400 to-brand-500" />
          {d.pts.map(([c, x]) => (
            <button
              key={c}
              onClick={() => setHl(c)}
              className={`absolute -translate-x-1/2 whitespace-nowrap rounded px-1 text-xs font-semibold transition ${c === hl ? 'bg-brand-600 text-white' : 'text-slate-700 dark:text-slate-300'}`}
              style={{ left: `${x}%`, top: c === hl ? 0 : 14 }}
            >
              {c}
              <span className="absolute left-1/2 top-full block h-2 w-0.5 -translate-x-1/2 bg-current" />
            </button>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs font-bold">
          <span>← {d.l}</span>
          <span>{d.r} →</span>
        </div>
      </div>
      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[15px] leading-7 dark:bg-slate-800/60">{d.mean}</p>
      <label className="mt-3 block text-sm">
        Highlight a country:{' '}
        <select className="input !inline-block !w-auto !py-1" value={hl} onChange={(e) => setHl(e.target.value)}>
          {countries.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>{' '}
        {!d.pts.some((p) => p[0] === hl) && <span className="text-slate-500">(not shown on this dimension in the slide)</span>}
      </label>
      <p className="mt-2 text-xs text-slate-500">The 6th dimension, Restraint vs Indulgence (IND), is listed on slide 10 but has no country examples on slide 11.</p>
    </Shell>
  )
}

export function HallContinuum() {
  const groups = [
    ['Scandinavians, Germans, Swiss', 8],
    ['English, North Americans, Australians', 34],
    ['Italians, French, Spanish, Greeks', 64],
    ['Asians, Arabs, Africans, Latin Americans', 90],
  ]
  return (
    <Shell title="Hall’s context continuum (from the slide)" source="Lecture: Week 3 Video 1, slide 27" extra={false}>
      <div className="relative mt-2 h-24">
        <div className="absolute left-0 right-0 top-16 h-1.5 rounded bg-gradient-to-r from-sky-500 to-rose-500" />
        {groups.map(([g, x]) => (
          <div key={g} className="absolute w-24 -translate-x-1/2 text-center text-[11px] font-semibold leading-tight sm:w-32 sm:text-xs" style={{ left: `${x}%`, top: 0 }}>
            <div className="rounded-md border border-slate-300 bg-white/80 px-1 py-1 dark:border-slate-600 dark:bg-slate-900">{g}</div>
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs font-bold">
        <span className="text-sky-700 dark:text-sky-300">← LOW context: say it explicitly</span>
        <span className="text-rose-700 dark:text-rose-300">HIGH context: meaning is in the context →</span>
      </div>
    </Shell>
  )
}

export function Iceberg() {
  return (
    <Shell title="Hall’s cultural iceberg (simplified from the slide)" source="Lecture: Week 3 Video 1, slide 23" extra={false}>
      <svg viewBox="0 0 400 260" className="mx-auto w-full max-w-md" role="img" aria-label="Iceberg: a small visible tip of behaviours and customs above water; attitudes, beliefs and core values hidden below">
        <rect x="0" y="70" width="400" height="190" className="fill-sky-200 dark:fill-sky-900/60" />
        <line x1="0" y1="70" x2="400" y2="70" strokeWidth="2" strokeDasharray="6 4" className="stroke-sky-600" />
        <polygon points="200,10 250,70 150,70" className="fill-white stroke-slate-400 dark:fill-slate-200" />
        <polygon points="150,70 250,70 330,250 70,250" className="fill-white/70 stroke-slate-400 dark:fill-slate-300/40" />
        <text x="200" y="60" textAnchor="middle" className="fill-slate-800 text-[11px] font-bold">
          Behaviours & customs
        </text>
        <text x="200" y="130" textAnchor="middle" className="fill-slate-800 text-[12px] font-bold dark:fill-white">
          Attitudes & beliefs
        </text>
        <text x="200" y="205" textAnchor="middle" className="fill-slate-800 text-[12px] font-bold dark:fill-white">
          Core values
        </text>
        <text x="200" y="222" textAnchor="middle" className="fill-slate-700 text-[10.5px] dark:fill-slate-200">
          (basic assumptions)
        </text>
        <text x="330" y="40" className="fill-slate-600 text-[11px] dark:fill-slate-300">
          Surface culture
        </text>
        <text x="330" y="54" className="fill-slate-600 text-[10px] dark:fill-slate-300">
          visible
        </text>
        <text x="6" y="160" className="fill-sky-900 text-[11px] font-semibold dark:fill-sky-100">
          Deep culture
        </text>
        <text x="6" y="174" className="fill-sky-900 text-[10px] dark:fill-sky-100">
          hidden
        </text>
      </svg>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Above the water: food, flags, festivals, music, dress, greetings. Below: communication styles and rules (eye contact, personal space, tone of voice), notions of courtesy and beauty, concepts of time and fairness, and attitudes to
        elders, work, authority and family.
      </p>
    </Shell>
  )
}

const ORIGINAL = 'The kind of language the child hears and how people respond to the child can affect the speed of language development.'
const STOP = new Set('the a an and of to can how is are be it in on for that this with as by at or their they he she his her its from'.split(' '))
const words = (t) =>
  t
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z\s']/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

function longestRun(a, b) {
  let best = 0
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      let k = 0
      while (a[i + k] && a[i + k] === b[j + k]) k++
      best = Math.max(best, k)
    }
  return best
}

export function ParaphraseChecker() {
  const [text, setText] = useState('')
  const [checked, setChecked] = useState(false)
  const o = words(ORIGINAL)
  const u = words(text)
  const content = u.filter((w) => !STOP.has(w))
  const oSet = new Set(o.filter((w) => !STOP.has(w)))
  const overlap = content.length ? Math.round((content.filter((w) => oSet.has(w)).length / content.length) * 100) : 0
  const run = longestRun(u, o)
  const cited = /\(\s*american speech[^)]*20\d\d\s*\)|\(\s*asha[^)]*20\d\d\s*\)|20\d\d\)/i.test(text)
  const msgs = []
  if (run >= 4) msgs.push(['bad', `You copied a run of ${run} words in a row from the original. Break it up: change the structure or use synonyms.`])
  if (overlap >= 60) msgs.push(['bad', `${overlap}% of your key words come straight from the original. That is too close: it looks like the “#2” example in the slides.`])
  else if (overlap >= 35) msgs.push(['ok', `${overlap}% of your key words come from the original. Keep technical terms (like “language development”), but try to change more of the rest.`])
  else msgs.push(['good', `Only ${overlap}% of your key words come from the original. Good: now make sure the MEANING is still the same (the checker can’t judge that).`])
  if (!cited) msgs.push(['bad', 'No in-text citation found. Add one, e.g. (American Speech Language Hearing Association, 2012).'])
  else msgs.push(['good', 'Citation included.'])
  const tone = { bad: 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200', ok: 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200', good: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200' }
  return (
    <Shell title="Practice tool: paraphrase the slide’s sentence" source="Extra tool (sentence from Week 3 Video 3)" intro={<>Original (American Speech Language Hearing Association, 2012): <em>“{ORIGINAL}”</em></>}>
      <textarea
        className="input min-h-[100px] leading-6"
        placeholder="Write your paraphrase here, with a citation at the end…"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setChecked(false)
        }}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button className="btn-soft" disabled={u.length < 5} onClick={() => setChecked(true)}>
          Check my paraphrase
        </button>
        <button className="btn-ghost" onClick={() => setText('The rate of language development can be influenced by children’s exposure to language and response to their language use (American Speech Language Hearing Association, 2012).')}>
          Show the slide’s example
        </button>
      </div>
      {checked && (
        <ul className="animate-fadeUp mt-3 space-y-1.5">
          {msgs.map(([t, m]) => (
            <li key={m} className={`rounded-lg px-3 py-2 text-sm ${tone[t]}`}>
              {m}
            </li>
          ))}
          <li className="text-xs text-slate-500">This tool only counts copied words. It cannot check meaning, so always compare your version with the original (step 3 of the four steps).</li>
        </ul>
      )}
    </Shell>
  )
}

export function CitationBuilder() {
  const [authors, setAuthors] = useState('Mason, Missingham')
  const [year, setYear] = useState('2019')
  const [page, setPage] = useState('')
  const [kind, setKind] = useState('para')
  const names = authors
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const n = names.length
  const y = year.trim() || 'n.d.'
  const pg = kind === 'quote' ? `, p. ${page.trim() || '?'}` : ''
  let paren
  let narr
  if (n === 0) {
    paren = '(Title or Organisation, ' + y + pg + ')'
    narr = 'Title or Organisation (' + y + pg + ')'
  } else if (n === 1) {
    paren = `(${names[0]}, ${y}${pg})`
    narr = `${names[0]} (${y}${pg})`
  } else if (n === 2) {
    paren = `(${names[0]} & ${names[1]}, ${y}${pg})`
    narr = `${names[0]} and ${names[1]} (${y}${pg})`
  } else {
    paren = `(${names[0]} et al., ${y}${pg})`
    narr = `${names[0]} et al. (${y}${pg})`
  }
  return (
    <Shell title="Practice tool: APA 7th in-text citation builder" source="Extra tool (APA 7th rules)">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Author surnames (separate with commas)</span>
          <input className="input" value={authors} onChange={(e) => setAuthors(e.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Year</span>
          <input className="input" value={year} onChange={(e) => setYear(e.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Are you paraphrasing or quoting?</span>
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="para">Paraphrase / summary (no page needed)</option>
            <option value="quote">Direct quotation (page number needed)</option>
          </select>
        </label>
        {kind === 'quote' && (
          <label className="text-sm">
            <span className="mb-1 block font-medium">Page number</span>
            <input className="input" value={page} onChange={(e) => setPage(e.target.value)} placeholder="e.g. 251" />
          </label>
        )}
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
          <div className="text-xs font-bold uppercase text-slate-500">End of sentence (emphasises the information)</div>
          <div className="font-mono text-sm">…young people {paren}.</div>
        </div>
        <div className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
          <div className="text-xs font-bold uppercase text-slate-500">Part of sentence (emphasises the author)</div>
          <div className="font-mono text-sm">{narr} argued that…</div>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Rules used: 1 author → (Surname, year). 2 authors → both names, joined by “&amp;” in brackets or “and” in a sentence. 3 or more authors → first surname + “et al.”. Quotes add the page.
      </p>
    </Shell>
  )
}
