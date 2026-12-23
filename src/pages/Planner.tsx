import { periodNameOf } from '@/content/period'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Bar, EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { accentVars } from '@/design/accents'
import { newId, progress, useProgress, type Assessment, type AssessmentKind, type PlanItem } from '@/features/progress/store'
import { preferences, useDates, usePreferences } from '@/features/preferences/preferences'
import { addDays, dayKey, dayStart, daysBetween } from '@/lib/dates'
import { makePlan, readiness, readinessLabel, replaceable, type PlanLesson } from '@/features/planner/planner'
import { usePlannerData, type UnitPlanData } from '@/features/planner/usePlannerData'

const KINDS: { id: AssessmentKind; label: string }[] = [
  { id: 'quiz', label: 'Quiz' },
  { id: 'test', label: 'Test' },
  { id: 'exam', label: 'Exam' },
  { id: 'assignment', label: 'Assignment' },
  { id: 'presentation', label: 'Presentation' },
  { id: 'other', label: 'Other' },
]
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MINUTE_CHOICES = [15, 30, 45, 60, 90, 120, 180, 240]
const SHOW_DAYS = 14

/** Assessment countdowns, how ready the student is for each, and a study plan they control. */
export function Planner() {
  const state = useProgress()
  const prefs = usePreferences()
  const dates = useDates()
  const data = usePlannerData()
  const [form, setForm] = useState<string | 'new' | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const today = dates.today()
  const byUnit = new Map(data.units.map((u) => [u.unit.id, u]))
  const dueDay = (a: Assessment) => dates.dayKey(a.due)

  const assessments = Object.entries(state.assessments).sort(([, a], [, b]) => a.due - b.due)
  const upcoming = assessments.filter(([, a]) => !a.completed && daysBetween(today, dueDay(a)) >= 0)
  const finished = assessments.filter(([, a]) => a.completed || daysBetween(today, dueDay(a)) < 0)

  const lessonsFor = (a: Assessment): PlanLesson[] => (byUnit.get(a.unit)?.lessons ?? []).filter((l) => a.weeks.includes(l.week))
  const questionsFor = (a: Assessment) => a.weeks.flatMap((w) => byUnit.get(a.unit)?.questions.get(w) ?? [])

  const makeMyPlan = () => {
    const { items, tight } = makePlan(
      upcoming.map(([id, a]) => ({ id, unit: a.unit, title: a.title, dueDay: dueDay(a), weeks: a.weeks })),
      data.units.flatMap((u) => u.lessons),
      state.plan,
      { today, studyDays: prefs.studyDays, dailyMinutes: prefs.planMinutes, periodName: (id, week) => {
        const u = byUnit.get(id)
        return u ? periodNameOf(u.unit, u.weeks, week) : `Week ${week}`
      } },
    )
    progress.savePlan({ remove: replaceable(state.plan, today), save: items.map((i) => [newId(), i]) })
    const names = tight
      .map((t) => state.assessments[t.assessment])
      .filter(Boolean)
      .map((a) => `${byUnit.get(a.unit)?.unit.code ?? a.unit} ${a.title}`)
    setMessage(
      items.length === 0
        ? 'Nothing to plan: add an upcoming assessment first, or every lesson it covers is already done.'
        : `Planned ${items.length} tasks.` + (names.length ? ` ${names.join(' and ')} need more time than your daily minutes allow, so some days are fuller. You could add study days or minutes per day.` : ''),
    )
  }

  if (data.loading) return <Shell><LoadingState label="Loading your units" /></Shell>
  if (data.error) return <Shell><ErrorState message="Your units could not be loaded." /></Shell>

  return (
    <Shell>
      <section aria-labelledby="assessments-heading" className="mb-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="assessments-heading" className="text-lg font-bold">
            Coming up
          </h2>
          {form !== 'new' && (
            <button type="button" className="btn-primary" onClick={() => setForm('new')}>
              <Icon name="flag" className="h-4 w-4" /> Add an assessment
            </button>
          )}
        </div>
        {form === 'new' && (
          <div className="card mb-4 p-5">
            <AssessmentForm units={data.units} today={today} tz={dates.tz} onCancel={() => setForm(null)} onSave={(a) => (progress.saveAssessment(newId(), a), setForm(null))} />
          </div>
        )}
        {upcoming.length === 0 && form !== 'new' ? (
          <EmptyState title="No assessments yet" icon="flag">
            Add the date of your next quiz, exam or assignment. You will see a countdown, how ready you are, and the planner can make a study plan for it.
          </EmptyState>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {upcoming.map(([id, a]) =>
              form === id ? (
                <li key={id} className="card p-5 md:col-span-2">
                  <AssessmentForm
                    units={data.units}
                    today={today}
                    tz={dates.tz}
                    initial={a}
                    onCancel={() => setForm(null)}
                    onSave={(next) => (progress.saveAssessment(id, next), setForm(null))}
                    onDelete={() => (progress.deleteAssessment(id), setForm(null))}
                  />
                </li>
              ) : (
                <AssessmentCard
                  key={id}
                  a={a}
                  unit={byUnit.get(a.unit)}
                  days={daysBetween(today, dueDay(a))}
                  when={`${dates.date(a.due)}, ${dates.time(a.due)}`}
                  lessons={lessonsFor(a)}
                  questions={questionsFor(a)}
                  answers={state.answers}
                  onEdit={() => setForm(id)}
                  onDone={() => progress.saveAssessment(id, { ...a, completed: true })}
                />
              ),
            )}
          </ul>
        )}
        {finished.length > 0 && (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-semibold text-slate-600 dark:text-slate-400">Finished and past ({finished.length})</summary>
            <ul className="mt-2 space-y-1">
              {finished.map(([id, a]) => (
                <li key={id} className="flex flex-wrap items-center gap-2">
                  <Badge>{byUnit.get(a.unit)?.unit.code ?? a.unit}</Badge>
                  <span className={a.completed ? 'line-through' : ''}>{a.title}</span>
                  <span className="text-slate-500">{dates.date(a.due)}</span>
                  {a.completed && (
                    <button type="button" className="btn-ghost !px-2 !py-0.5" onClick={() => progress.saveAssessment(id, { ...a, completed: false })}>
                      Not done yet
                    </button>
                  )}
                  <button type="button" className="btn-ghost !px-2 !py-0.5" onClick={() => setForm(id)}>
                    Edit
                  </button>
                </li>
              ))}
            </ul>
            {finished.some(([id]) => form === id) && (
              <div className="card mt-3 p-5">
                {finished
                  .filter(([id]) => form === id)
                  .map(([id, a]) => (
                    <AssessmentForm key={id} units={data.units} today={today} tz={dates.tz} initial={a} onCancel={() => setForm(null)} onSave={(n) => (progress.saveAssessment(id, n), setForm(null))} onDelete={() => (progress.deleteAssessment(id), setForm(null))} />
                  ))}
              </div>
            )}
          </details>
        )}
      </section>

      <PlanSection today={today} units={data.units} upcoming={upcoming.length} message={message} onMake={makeMyPlan} dateLabel={(d) => dates.date(dates.dayStart(d) + 12 * 3_600_000)} />
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Planner" title="Assessments and study plan">
        Add your quiz and exam dates to see how many days are left and how ready you are. Then let the planner suggest what to study each day. You can tick off, skip or move any task.
      </PageHeader>
      {children}
    </div>
  )
}

// ---------- Assessments ----------

type Draft = Omit<Assessment, 'editedAt'>

function AssessmentForm({ units, today, tz, initial, onSave, onCancel, onDelete }: { units: UnitPlanData[]; today: string; tz: string; initial?: Assessment; onSave: (a: Draft) => void; onCancel: () => void; onDelete?: () => void }) {
  const first = units[0]
  const startDay = initial ? dayKey(initial.due, tz) : addDays(today, 7)
  const startTime = initial ? new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(initial.due) : '09:00'
  const [unit, setUnit] = useState(initial?.unit ?? first?.unit.id ?? '')
  const [quiz, setQuiz] = useState(initial?.quiz ?? '')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [kind, setKind] = useState<AssessmentKind>(initial?.kind ?? 'quiz')
  const [day, setDay] = useState(startDay)
  const [time, setTime] = useState(startTime)
  const [weeks, setWeeks] = useState<number[]>(initial?.weeks ?? [])
  const [weight, setWeight] = useState(initial?.weight != null ? String(initial.weight) : '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [confirm, setConfirm] = useState(false)
  const ids = { unit: useId(), quiz: useId(), title: useId(), kind: useId(), day: useId(), time: useId(), weight: useId(), notes: useId() }
  const u = units.find((x) => x.unit.id === unit)

  const pickQuiz = (qid: string) => {
    setQuiz(qid)
    const q = u?.quizzes.find((x) => x.id === qid)
    if (q) {
      setTitle(q.title)
      setWeeks(q.weekNumbers)
      setKind('quiz')
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !unit || !day) return
    const [h, m] = (time || '09:00').split(':').map(Number)
    // Midnight of that day in the student's time zone, plus the time of day.
    onSave({ unit, quiz: quiz || null, title: title.trim(), kind, due: dayStart(day, tz) + (h * 60 + m) * 60_000, weeks, weight: weight === '' ? null : Math.min(100, Math.max(0, Number(weight))), notes, completed: initial?.completed ?? false })
  }

  return (
    <form onSubmit={submit} className="space-y-4" onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={ids.unit} label="Unit">
          <select
            id={ids.unit}
            className="input"
            value={unit}
            onChange={(e) => {
              setUnit(e.target.value)
              setQuiz('')
              setWeeks([])
            }}
          >
            {units.map((x) => (
              <option key={x.unit.id} value={x.unit.id}>
                {x.unit.code} {x.unit.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id={ids.quiz} label="Which assessment?">
          <select id={ids.quiz} className="input" value={quiz} onChange={(e) => pickQuiz(e.target.value)}>
            <option value="">Something else (type it below)</option>
            {u?.quizzes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title}: {q.description}
              </option>
            ))}
          </select>
        </Field>
        <Field id={ids.title} label="Name">
          <input id={ids.title} className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required placeholder="e.g. Quiz 1" />
        </Field>
        <Field id={ids.kind} label="Type">
          <select id={ids.kind} className="input" value={kind} onChange={(e) => setKind(e.target.value as AssessmentKind)}>
            {KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id={ids.day} label="Date">
          <input id={ids.day} type="date" className="input" value={day} onChange={(e) => setDay(e.target.value)} required />
        </Field>
        <Field id={ids.time} label="Time">
          <input id={ids.time} type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
      </div>
      {u && u.weeks.length > 0 && (
        <fieldset>
          <legend className="mb-1 text-sm font-bold">What it covers</legend>
          <div className="flex flex-wrap gap-2">
            {u.weeks.map((w) => (
              <label key={w.id} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm dark:border-slate-700">
                <input type="checkbox" className="h-4 w-4" checked={weeks.includes(w.number)} onChange={(e) => setWeeks(e.target.checked ? [...weeks, w.number] : weeks.filter((x) => x !== w.number))} />
                {periodNameOf(u.unit, u.weeks, w.number)}: {w.shortTitle}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <Field id={ids.weight} label="Worth (% of grade)" hint="optional">
          <input id={ids.weight} type="number" min={0} max={100} step="0.5" inputMode="decimal" className="input" value={weight} onChange={(e) => setWeight(e.target.value)} />
        </Field>
        <Field id={ids.notes} label="Notes" hint="optional">
          <input id={ids.notes} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} placeholder="e.g. Online, 45 minutes, open book" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-primary">
          Save
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        {onDelete &&
          (confirm ? (
            <span className="ml-auto flex flex-wrap items-center gap-1 text-sm">
              Delete it? Its tasks stay in your plan.
              <button type="button" className="btn bg-rose-600 !px-2.5 !py-1 text-white hover:bg-rose-700" onClick={onDelete}>
                Yes, delete
              </button>
              <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => setConfirm(false)}>
                Keep
              </button>
            </span>
          ) : (
            <button type="button" className="btn-ghost ml-auto text-rose-600 dark:text-rose-400" onClick={() => setConfirm(true)}>
              Delete
            </button>
          ))}
      </div>
    </form>
  )
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-bold">
        {label} {hint && <span className="font-normal text-slate-500">({hint})</span>}
      </label>
      {children}
    </div>
  )
}

const countdown = (days: number) => (days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`)

function AssessmentCard({
  a,
  unit,
  days,
  when,
  lessons,
  questions,
  answers,
  onEdit,
  onDone,
}: {
  a: Assessment
  unit?: UnitPlanData
  days: number
  when: string
  lessons: PlanLesson[]
  questions: string[]
  answers: Record<string, { correct: boolean }>
  onEdit: () => void
  onDone: () => void
}) {
  const r = readiness(lessons, questions, answers)
  const base = unit ? `/units/${unit.unit.slug}` : ''
  return (
    <li className="card flex flex-col overflow-hidden" style={unit ? accentVars(unit.unit.accent) : undefined}>
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="accent">{unit?.unit.code ?? a.unit}</Badge>
            <Badge>{KINDS.find((k) => k.id === a.kind)?.label}</Badge>
            {a.weight != null && <Badge>{a.weight}%</Badge>}
          </div>
          <h3 className="mt-1.5 break-words text-lg font-bold">{a.title}</h3>
          <div className="text-sm text-slate-600 dark:text-slate-400">{when}</div>
        </div>
        <div className={`shrink-0 rounded-xl px-3 py-2 text-center ${days <= 3 ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' : 'bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200'}`}>
          <div className="text-2xl font-extrabold tabular-nums leading-none">{days}</div>
          <div className="text-[11px] font-semibold">{days === 1 ? 'day left' : 'days left'}</div>
        </div>
      </div>
      <div className="flex flex-1 flex-col px-5 py-4">
        <div className="mb-1 flex justify-between text-sm">
          <span className="font-semibold">{readinessLabel(r.score)}</span>
          <span className="text-slate-500">{countdown(days)}</span>
        </div>
        <Bar value={r.score} label={`Readiness ${r.score}%`} />
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          <Stat label="Lessons read" value={`${r.lessonsDone}/${r.lessonsTotal}`} />
          <Stat label="Questions tried" value={`${r.questionsTried}/${r.questionsTotal}`} />
          <Stat label="Right last time" value={r.questionsTried ? `${Math.round((100 * r.questionsRight) / r.questionsTried)}%` : '–'} />
        </dl>
        {a.notes && <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{a.notes}</p>}
        {a.weeks.length === 0 ? (
          <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">Choose what it covers (Edit) to see readiness and get a plan.</p>
        ) : (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-semibold">Lesson by lesson</summary>
            <div className="mt-2 space-y-3">
              {a.weeks.map((w) => {
                const ls = lessons.filter((l) => l.week === w).sort((x, y) => x.order - y.order)
                const qs = unit?.questions.get(w) ?? []
                const tried = qs.filter((k) => answers[k])
                const right = tried.filter((k) => answers[k].correct).length
                return (
                  <div key={w}>
                    <div className="font-semibold">
                      {unit ? periodNameOf(unit.unit, unit.weeks, w) : `Week ${w}`}
                    </div>
                    <ul className="mt-1 space-y-1">
                      {ls.map((l) => (
                        <li key={l.key} className="flex items-center gap-2">
                          <Icon name={l.done ? 'check' : 'book'} className={`h-4 w-4 shrink-0 ${l.done ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <Link to={`${base}/lessons/${l.key}`} className="min-w-0 truncate hover:text-accent-700 dark:hover:text-accent-300">
                            {l.title}
                          </Link>
                          <span className="sr-only">{l.done ? '(read)' : '(not read yet)'}</span>
                        </li>
                      ))}
                      <li className="flex items-center gap-2">
                        <Icon name="quiz" className="h-4 w-4 shrink-0 text-slate-400" />
                        <Link to={`${base}/practice?week=${w}&mode=ordered`} className="hover:text-accent-700 dark:hover:text-accent-300">
                          Practice questions: {tried.length}/{qs.length} tried{tried.length ? `, ${right} right` : ''}
                        </Link>
                      </li>
                    </ul>
                  </div>
                )
              })}
            </div>
          </details>
        )}
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          {a.quiz && unit && (
            <Link to={`${base}/practice?quiz=${a.quiz}&mode=random`} className="btn-soft !py-1.5">
              <Icon name="quiz" className="h-4 w-4" /> Practise
            </Link>
          )}
          <button type="button" className="btn-ghost !py-1.5" onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="btn-ghost !py-1.5" onClick={onDone}>
            <Icon name="check" className="h-4 w-4" /> Mark as done
          </button>
        </div>
      </div>
    </li>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-2 py-1.5 dark:bg-slate-800/60">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="text-sm font-bold tabular-nums">{value}</dd>
    </div>
  )
}

// ---------- The plan ----------

function PlanSection({ today, units, upcoming, message, onMake, dateLabel }: { today: string; units: UnitPlanData[]; upcoming: number; message: string | null; onMake: () => void; dateLabel: (day: string) => string }) {
  const state = useProgress()
  const prefs = usePreferences()
  const [more, setMore] = useState(0)
  const [adding, setAdding] = useState(false)
  const byUnit = new Map(units.map((u) => [u.unit.id, u]))
  const items = Object.entries(state.plan)
  const missed = items.filter(([, p]) => p.status === 'todo' && daysBetween(today, p.day) < 0).sort(([, a], [, b]) => a.day.localeCompare(b.day))
  const lastDay = items.reduce((m, [, p]) => (p.day > m ? p.day : m), today)
  const span = Math.max(SHOW_DAYS, 0) + more
  const days = Array.from({ length: Math.min(span, Math.max(1, daysBetween(today, lastDay) + 1)) }, (_, i) => addDays(today, i))
  const hasPlan = items.some(([, p]) => daysBetween(today, p.day) >= 0)
  const save = (id: string, p: PlanItem) => progress.savePlan({ save: [[id, p]] })
  const daysIds = { minutes: useId() }

  return (
    <section aria-labelledby="plan-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="plan-heading" className="text-lg font-bold">
          My study plan
        </h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" onClick={() => setAdding((x) => !x)} aria-expanded={adding}>
            Add a task
          </button>
          <button type="button" className="btn-primary" onClick={onMake} disabled={!upcoming}>
            <Icon name="redo" className="h-4 w-4" /> {hasPlan ? 'Update my plan' : 'Make my plan'}
          </button>
        </div>
      </div>

      <div className="card mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 p-4 text-sm">
        <fieldset className="flex flex-wrap items-center gap-1.5">
          <legend className="mr-2 float-left font-semibold">Study days</legend>
          {WEEKDAYS.map((d, i) => {
            const on = (prefs.studyDays & (1 << i)) !== 0
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  const next = prefs.studyDays ^ (1 << i)
                  if (next) preferences.update({ studyDays: next })
                }}
                className={`rounded-lg border px-2 py-1 text-xs font-semibold ${on ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200' : 'border-slate-200 text-slate-500 dark:border-slate-700'}`}
              >
                {d}
              </button>
            )
          })}
        </fieldset>
        <div className="flex items-center gap-2">
          <label htmlFor={daysIds.minutes} className="font-semibold">
            Minutes per day
          </label>
          <select id={daysIds.minutes} className="input !w-auto !py-1" value={prefs.planMinutes} onChange={(e) => preferences.update({ planMinutes: Number(e.target.value) })}>
            {[...new Set([...MINUTE_CHOICES, prefs.planMinutes])]
              .sort((a, b) => a - b)
              .map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
          </select>
        </div>
        <p className="w-full text-xs text-slate-500">
          Changing these does not move tasks already planned. Press {hasPlan ? 'Update my plan' : 'Make my plan'} to plan again; tasks you finished, skipped or added yourself are kept.
        </p>
      </div>

      {message && (
        <p role="status" className="mb-4 rounded-xl bg-accent-50 px-4 py-3 text-sm text-accent-800 dark:bg-accent-900/30 dark:text-accent-100">
          {message}
        </p>
      )}
      {adding && <AddTask units={units} today={today} onDone={() => setAdding(false)} />}

      {missed.length > 0 && (
        <div className="card mb-4 border-amber-300 p-4 dark:border-amber-800">
          <h3 className="mb-2 font-bold text-amber-800 dark:text-amber-200">Missed ({missed.length})</h3>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {missed.map(([id, p]) => (
              <TaskRow key={id} id={id} p={p} unit={p.unit ? byUnit.get(p.unit) : undefined} today={today} onSave={save} missed dayLabel={dateLabel(p.day)} />
            ))}
          </ul>
          <button
            type="button"
            className="btn-soft mt-2 !py-1.5"
            onClick={() => progress.savePlan({ save: missed.map(([id, p]) => [id, { ...p, day: today }]) })}
          >
            Move all to today
          </button>
        </div>
      )}

      {!hasPlan && !missed.length ? (
        <EmptyState title="No plan yet" icon="target">
          {upcoming ? 'Press Make my plan and the planner will spread the lessons and practice you still need over the days before each assessment.' : 'Add an assessment above, then press Make my plan.'}
        </EmptyState>
      ) : (
        <ol className="space-y-3">
          {days.map((d) => {
            const list = items.filter(([, p]) => p.day === d).sort(([, a], [, b]) => a.position - b.position || a.title.localeCompare(b.title))
            const todo = list.filter(([, p]) => p.status === 'todo').reduce((n, [, p]) => n + p.minutes, 0)
            return (
              <li key={d} className="card p-4">
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-bold">
                    {d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : dateLabel(d)}
                    {d === today || d === addDays(today, 1) ? <span className="ml-2 text-sm font-normal text-slate-500">{dateLabel(d)}</span> : null}
                  </h3>
                  {list.length > 0 && <span className="text-xs text-slate-500">{todo ? `${todo} min to do` : 'All done'}</span>}
                </div>
                {list.length === 0 ? (
                  <p className="text-sm text-slate-500">Nothing planned.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                    {list.map(([id, p]) => (
                      <TaskRow key={id} id={id} p={p} unit={p.unit ? byUnit.get(p.unit) : undefined} today={today} onSave={save} dayLabel={dateLabel(p.day)} />
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {hasPlan && daysBetween(today, lastDay) + 1 > span && (
        <button type="button" className="btn-ghost mt-3" onClick={() => setMore((m) => m + SHOW_DAYS)}>
          Show more days
        </button>
      )}
    </section>
  )
}

function taskLink(p: PlanItem, unit?: UnitPlanData): string | null {
  if (!unit) return p.kind === 'flashcards' ? '/review' : null
  const base = `/units/${unit.unit.slug}`
  if (p.kind === 'lesson' && p.target) return `${base}/lessons/${p.target}`
  if (p.kind === 'practice' && p.target) return `${base}/practice?week=${p.target}&mode=ordered`
  if (p.kind === 'flashcards') return `/review?unit=${unit.unit.id}`
  if (p.kind === 'review') {
    const a = p.assessment ? progress.get().assessments[p.assessment] : undefined
    return a?.quiz ? `${base}/practice?quiz=${a.quiz}&mode=random` : `${base}/quiz`
  }
  return null
}

function TaskRow({ id, p, unit, today, onSave, missed = false, dayLabel }: { id: string; p: PlanItem; unit?: UnitPlanData; today: string; onSave: (id: string, p: PlanItem) => void; missed?: boolean; dayLabel: string }) {
  const [moving, setMoving] = useState(false)
  const [day, setDay] = useState(p.day)
  const href = taskLink(p, unit)
  const done = p.status === 'done'
  const skipped = p.status === 'skipped'
  const checkId = useId()
  const moveId = useId()
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm">
      <input id={checkId} type="checkbox" className="h-5 w-5 shrink-0" checked={done} onChange={(e) => onSave(id, { ...p, status: e.target.checked ? 'done' : 'todo' })} />
      <label htmlFor={checkId} className="sr-only">
        Done: {p.title}
      </label>
      <div className={`min-w-0 flex-1 ${done || skipped ? 'text-slate-400 line-through' : ''}`}>
        {href ? (
          <Link to={href} className="font-medium hover:text-accent-700 dark:hover:text-accent-300">
            {p.title}
          </Link>
        ) : (
          <span className="font-medium">{p.title}</span>
        )}
        <span className="ml-2 whitespace-nowrap text-xs text-slate-500">
          {unit && <>{unit.unit.code} · </>}
          {p.minutes} min{missed && <> · {dayLabel}</>}
          {skipped && <> · skipped</>}
          {p.source === 'manual' && <> · added by you</>}
        </span>
      </div>
      {moving ? (
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault()
            if (day) onSave(id, { ...p, day, status: 'todo' })
            setMoving(false)
          }}
        >
          <label htmlFor={moveId} className="sr-only">
            Move to day
          </label>
          <input id={moveId} type="date" className="input !w-auto !py-1" value={day} min={today} onChange={(e) => setDay(e.target.value)} />
          <button type="submit" className="btn-soft !px-2.5 !py-1">
            Move
          </button>
          <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => setMoving(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <span className="flex gap-1">
          {!done && (
            <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => onSave(id, { ...p, status: skipped ? 'todo' : 'skipped' })} aria-label={`${skipped ? 'Unskip' : 'Skip'}: ${p.title}`}>
              {skipped ? 'Unskip' : 'Skip'}
            </button>
          )}
          <button type="button" className="btn-ghost !px-2.5 !py-1" onClick={() => setMoving(true)} aria-label={`Move to another day: ${p.title}`}>
            Move
          </button>
          {p.source === 'manual' && (
            <button type="button" className="btn-ghost !px-2.5 !py-1 text-rose-600 dark:text-rose-400" onClick={() => progress.savePlan({ remove: [id] })} aria-label={`Delete: ${p.title}`}>
              Delete
            </button>
          )}
        </span>
      )}
    </li>
  )
}

function AddTask({ units, today, onDone }: { units: UnitPlanData[]; today: string; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [day, setDay] = useState(today)
  const [minutes, setMinutes] = useState(30)
  const [unit, setUnit] = useState('')
  const ids = { title: useId(), day: useId(), minutes: useId(), unit: useId() }
  return (
    <form
      className="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim() || !day) return
        progress.savePlan({ save: [[newId(), { day, unit: unit || null, assessment: null, kind: 'custom', target: null, title, minutes, status: 'todo', source: 'manual', position: 999 }]] })
        onDone()
      }}
    >
      <Field id={ids.title} label="Task">
        <input id={ids.title} className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required placeholder="e.g. Redo workshop 3 questions" />
      </Field>
      <Field id={ids.day} label="Day">
        <input id={ids.day} type="date" className="input" value={day} min={today} onChange={(e) => setDay(e.target.value)} required />
      </Field>
      <Field id={ids.minutes} label="Minutes">
        <input id={ids.minutes} type="number" min={5} max={480} step={5} className="input sm:!w-24" value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 30)} />
      </Field>
      <Field id={ids.unit} label="Unit">
        <select id={ids.unit} className="input" value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="">None</option>
          {units.map((u) => (
            <option key={u.unit.id} value={u.unit.id}>
              {u.unit.code}
            </option>
          ))}
        </select>
      </Field>
      <button type="submit" className="btn-primary">
        Add
      </button>
    </form>
  )
}
