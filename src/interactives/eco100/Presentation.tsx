/** Presentation practice for slides 8 to 10 of the TechnoSmart assignment. */
import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/Icon'
import { Badge, Collapsible } from '@/components/ui'
import { renderInline } from '@/content/inline'
import { Seg } from '../legacy/Plot'
import { clock, paceComment, practice, usePractice, withNames } from './rehearsal'
import type { CaseSlideProps, HandoverNamesProps, LecturerQuestionsProps, SlideRehearsalProps, SlideScriptProps } from './presentation.schema'
import slide8 from './slides/slide-8.webp'
import slide9 from './slides/slide-9.webp'
import slide10 from './slides/slide-10.webp'

const PICTURES = { 8: slide8, 9: slide9, 10: slide10 }

export function CaseSlide({ slide, alt }: CaseSlideProps) {
  return (
    <figure className="!my-4">
      <img src={PICTURES[slide]} width={1000} height={563} alt={alt} className="h-auto w-full rounded-xl border border-slate-200 dark:border-slate-700" />
      <figcaption className="mt-1 text-xs text-slate-600 dark:text-slate-400">Slide {slide} from your presentation</figcaption>
    </figure>
  )
}

function Script({ say, next, nextLabel }: { say: string[]; next: string; nextLabel: string }) {
  const p = usePractice()
  return (
    <>
      {say.map((s, i) => (
        <p key={i}>{renderInline(withNames(s, p))}</p>
      ))}
      <p className="border-t border-slate-200 pt-3 dark:border-slate-700">
        <strong>{nextLabel}:</strong> {renderInline(withNames(next, p))}
      </p>
    </>
  )
}

export function SlideScript({ seconds, say, next, nextLabel }: SlideScriptProps) {
  return (
    <section className="card my-4 px-5 py-3" aria-label="What to say">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-bold">What to say</span>
        <span className="text-slate-600 dark:text-slate-400">about {seconds} seconds</span>
      </div>
      <Script say={say} next={next} nextLabel={nextLabel} />
    </section>
  )
}

export function HandoverNames({ opening, closing }: HandoverNamesProps) {
  const p = usePractice()
  return (
    <section className="card my-4 p-5" aria-label="Names for your handovers">
      <div className="font-bold">Names for your handovers</div>
      <p className="!mt-1 text-sm">These go into your script. They stay on this device and are not saved to your account.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ['prev', 'Speaker before you'],
            ['next', 'Speaker after you'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="text-sm font-medium">
            <span className="mb-1 block">{label}</span>
            <input className="input" autoComplete="off" maxLength={60} value={p[k]} onChange={(e) => practice.set({ [k]: e.target.value })} />
          </label>
        ))}
      </div>
      <h4 className="!mb-0 !mt-4">Your opening</h4>
      <p className="!mt-1">{renderInline(withNames(opening, p))}</p>
      <h4 className="!mb-0">Your closing</h4>
      {closing.map((c, i) => (
        <p key={i} className="!mt-1">
          {renderInline(withNames(c, p))}
        </p>
      ))}
    </section>
  )
}

type Notes = 'full' | 'keys' | 'none'
const NOTES: [Notes, string][] = [
  ['full', 'Full script'],
  ['keys', 'Keywords'],
  ['none', 'No notes'],
]

export function SlideRehearsal({ slides, checklist }: SlideRehearsalProps) {
  const p = usePractice()
  const [notes, setNotes] = useState<Notes>('full')
  const [i, setI] = useState(0)
  const [times, setTimes] = useState(() => slides.map(() => 0))
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const last = useRef(0)
  const s = slides[i]
  const target = slides.reduce((a, x) => a + x.seconds, 0)
  const total = times.reduce((a, b) => a + b, 0)
  const over = times[i] > s.seconds + 15

  useEffect(() => {
    if (!running) return
    last.current = Date.now()
    const t = window.setInterval(() => {
      const now = Date.now()
      const passed = (now - last.current) / 1000
      last.current = now
      setTimes((ts) => ts.map((x, k) => (k === i ? x + passed : x)))
    }, 250)
    return () => window.clearInterval(t)
  }, [running, i])

  const finish = () => {
    setRunning(false)
    if (total < 5) return setResult('Press “Start timer” and present every slide to get a result.')
    practice.addRun(Math.round(total), notes)
    setResult(`${clock(total)} in total, and the target is about ${clock(target)}. ${slides.map((x, k) => `Slide ${x.slide}: ${clock(times[k])}`).join(', ')}. ${paceComment(total, target)}`)
  }
  const restart = () => {
    setRunning(false)
    setTimes(slides.map(() => 0))
    setI(0)
    setResult(null)
  }
  const keywords = (
    <ul>
      {s.keys.map((k, n) => (
        <li key={n}>{renderInline(k)}</li>
      ))}
    </ul>
  )

  return (
    <div>
      <section className="card my-4 p-4 sm:p-5" aria-label="Rehearsal">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Seg options={NOTES} value={notes} onChange={setNotes} />
          <div className="text-right">
            <div role="timer" className={`font-mono text-3xl font-bold tabular-nums ${over ? 'text-rose-700 dark:text-rose-300' : ''}`}>
              {clock(total)}
            </div>
            <div className="text-xs">
              This slide {clock(times[i])}, aim for {clock(s.seconds)}
            </div>
          </div>
        </div>
        <CaseSlide slide={s.slide} alt={s.alt} />
        {notes === 'full' && <Script say={s.say} next={s.next} nextLabel="Then" />}
        {notes === 'keys' && keywords}
        {notes === 'none' && (
          <Collapsible key={i} title="I’m stuck. Show keywords">
            {keywords}
          </Collapsible>
        )}
        {result === null ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={() => setRunning(!running)}>
              {running ? 'Pause' : total > 0 ? 'Carry on' : 'Start timer'}
            </button>
            <button type="button" className="btn-soft" onClick={() => (i < slides.length - 1 ? setI(i + 1) : finish())}>
              {i < slides.length - 1 ? `Next: slide ${slides[i + 1].slide}` : 'Finish'}
            </button>
            <button type="button" className="btn-ghost" onClick={restart}>
              <Icon name="redo" className="h-4 w-4" /> Start again
            </button>
          </div>
        ) : (
          <div role="status">
            <p>{result}</p>
            <button type="button" className="btn-primary" onClick={restart}>
              Rehearse again
            </button>
          </div>
        )}
      </section>

      {p.runs.length > 0 && (
        <section className="card my-4 p-5" aria-label="Your rehearsals">
          <div className="font-bold">Your last rehearsals</div>
          <p className="!my-1 text-sm">Target: about {clock(target)}. Kept on this device.</p>
          <ol className="!list-none space-y-1 !pl-0 text-sm">
            {p.runs.slice(-5).reverse().map((r) => (
              <li key={r.at} className="flex justify-between gap-3">
                <span>
                  {new Date(r.at).toLocaleDateString()} · {NOTES.find(([k]) => k === r.notes)?.[1]}
                </span>
                <span className="font-mono tabular-nums">{clock(r.seconds)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {checklist.map((g) => (
        <fieldset key={g.title} className="card my-4 p-5">
          <legend className="float-left mb-2 w-full font-bold">{g.title}</legend>
          <div className="clear-both grid gap-2">
            {g.items.map((it) => (
              <label key={it.id} className="flex items-start gap-2.5 text-[15px]">
                <input type="checkbox" className="mt-1.5 h-4 w-4 shrink-0" checked={!!p.ticks[it.id]} onChange={(e) => practice.tick(it.id, e.target.checked)} />
                <span>{renderInline(it.text)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

export function LecturerQuestions({ questions }: LecturerQuestionsProps) {
  const p = usePractice()
  const [level, setLevel] = useState<'All' | 'Basic' | 'Medium' | 'Hard'>('All')
  const shown = questions.filter((q) => level === 'All' || q.level === level)
  const ready = questions.filter((q) => p.ticks[q.id]).length
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Seg options={(['All', 'Basic', 'Medium', 'Hard'] as const).map((x) => [x, x] as const)} value={level} onChange={setLevel} />
        <span className="text-sm font-semibold" aria-live="polite">
          {ready} of {questions.length} ready
        </span>
      </div>
      {shown.map((q) => (
        <article key={q.id} className="card my-4 p-5">
          <div className="flex gap-1.5">
            <Badge>{q.level}</Badge>
            <Badge>Slide {q.slide}</Badge>
          </div>
          <h4 className="!mb-1 !mt-2 text-lg font-bold">{renderInline(q.question)}</h4>
          <p className="!my-1 text-[15px]">
            <strong>What they want to know:</strong> {renderInline(q.wants)}
          </p>
          <Collapsible title="Show the model answer" tone="answer">
            <p>{renderInline(q.answer)}</p>
            <p>
              <strong>Why it works:</strong> {renderInline(q.why)}
            </p>
            <p>
              <strong>Example:</strong> {renderInline(q.example)}
            </p>
          </Collapsible>
          <label className="flex items-center gap-2.5 text-[15px]">
            <input type="checkbox" className="h-4 w-4" checked={!!p.ticks[q.id]} onChange={(e) => practice.tick(q.id, e.target.checked)} />
            <span>I can answer this without help</span>
          </label>
        </article>
      ))}
    </div>
  )
}
