import { periodName } from '@/content/period'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Badge, Bar, ErrorState, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { progress, useProgress, type GoalKind } from '@/features/progress/store'
import { useDates } from '@/features/preferences/preferences'
import { useAuth } from '@/features/auth/auth'
import { addDays, dayStart, daysBetween } from '@/lib/dates'
import {
  GOAL_LABEL,
  LEVELS,
  METRIC_LABEL,
  METRIC_OF,
  bestStreak,
  currentStreak,
  dayMet,
  goalFor,
  goalProgress,
  goalText,
  UNIT_WORD,
  yearRange,
  level,
  studied,
  totals,
  type Activity,
  type DayStats,
  type Metric,
} from '@/features/insights/activity'
import { useActivity, useQuestionStats } from '@/features/insights/useInsights'
import { KIND_LABEL, MIN_ANSWERS, WEAK_BELOW, groupRows, type GroupDef, type GroupRow } from '@/features/insights/weakTopics'
import { usePlannerData, type UnitPlanData } from '@/features/planner/usePlannerData'
import { BadgesSection } from '@/features/achievements/Badges'

/** Daily goal and streak, the study heatmap and weak topics. */
export function MyProgress() {
  const state = useProgress()
  const dates = useDates()
  const { session, configured } = useAuth()
  const today = dates.today()
  const [from, to] = yearRange(today)
  const { activity, fromAccount } = useActivity(from, to)
  const month = totals(activity, addDays(today, -29), today)
  const { hash } = useLocation()
  // Links such as /progress#badges open at that section.
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView?.()
  }, [hash])

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Progress" title="My progress">
        Your daily goal, your streak, every day you studied this year, the topics that need more practice, and your badges. Only real study counts: focus time, finished lessons, answered questions and flashcard
        reviews.
        {!session && (configured ? ' Signed out, this shows only what this device remembers.' : ' This shows what this device remembers.')}
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <GoalCard activity={activity} today={today} />
        <section aria-labelledby="month-heading" className="card p-5 lg:col-span-2">
          <h2 id="month-heading" className="font-bold">
            Last 30 days
          </h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label="Days studied" value={month.days} />
            <Stat label="Minutes focused" value={month.m} />
            <Stat label="Questions answered" value={month.q} />
            <Stat label="Flashcards reviewed" value={month.c} />
            <Stat label="Lessons finished" value={month.l} />
          </dl>
          {session && !fromAccount && <p className="mt-3 text-xs text-slate-500">Showing this device only until your account answers.</p>}
        </section>
      </div>

      <Heatmap activity={activity} from={from} today={today} goals={state.goals} />
      <WeakTopics />
      <BadgesSection />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
      <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="text-2xl font-extrabold tabular-nums">{value.toLocaleString()}</dd>
    </div>
  )
}

const KINDS: GoalKind[] = ['any', 'minutes', 'questions', 'cards', 'lessons']
const DEFAULT_TARGET: Record<GoalKind, number> = {
  any: 1,
  minutes: 30,
  questions: 10,
  cards: 20,
  lessons: 1,
}

function GoalCard({ activity, today }: { activity: Activity; today: string }) {
  const state = useProgress()
  const goal = goalFor(today, state.goals)
  const [editing, setEditing] = useState(false)
  const [kind, setKind] = useState<GoalKind>(goal.kind)
  const [target, setTarget] = useState(goal.target)
  const [done, need] = goalProgress(activity[today], goal)
  const met = done >= need
  const streak = currentStreak(activity, state.goals, today)
  const best = Math.max(streak, bestStreak(activity, state.goals, today))
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const ids = useId()

  return (
    <section aria-labelledby={`${ids}-h`} className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={`${ids}-h`} className="font-bold">
            Today's goal
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{goalText(goal.kind, goal.target)}</p>
        </div>
        <button type="button" className="btn-ghost !px-2 text-sm" onClick={() => (setKind(goal.kind), setTarget(goal.target), setEditing((e) => !e))} aria-expanded={editing}>
          {editing ? 'Cancel' : 'Change goal'}
        </button>
      </div>

      {editing ? (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            progress.setGoal(today, kind, kind === 'any' ? 1 : target)
            setEditing(false)
          }}
        >
          <label className="block text-sm font-semibold">
            What counts
            <select className="input mt-1 w-full" value={kind} onChange={(e) => (setKind(e.target.value as GoalKind), setTarget(DEFAULT_TARGET[e.target.value as GoalKind]))}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {GOAL_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          {kind !== 'any' && (
            <label className="block text-sm font-semibold">
              How many a day
              <input className="input mt-1 w-full" type="number" min={1} max={1000} value={target} onChange={(e) => setTarget(Number(e.target.value) || 1)} />
            </label>
          )}
          <p className="text-xs text-slate-500">The new goal starts today. Earlier days keep the goal they had, so your streak stays fair.</p>
          <button className="btn-primary" type="submit">
            Save goal
          </button>
        </form>
      ) : (
        <>
          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 font-semibold">
                {met ? <Icon name="check" className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : null}
                {met ? 'Goal met today' : goal.kind === 'any' ? 'Not studied yet today' : `${done} of ${need} ${UNIT_WORD[goal.kind]}`}
              </span>
              <span className="tabular-nums text-slate-500">{Math.min(100, Math.round((100 * done) / need))}%</span>
            </div>
            <Bar value={(100 * done) / need} label="Progress towards today's goal" />
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Icon name="flame" className={`h-8 w-8 ${streak ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'}`} />
              <div>
                <div className="text-2xl font-extrabold leading-none tabular-nums" data-testid="streak">
                  {streak}
                </div>
                <div className="text-xs text-slate-500">day streak</div>
              </div>
            </div>
            <div className="text-sm text-slate-600 dark:text-slate-300">
              Best: <span className="font-bold tabular-nums">{best}</span> {best === 1 ? 'day' : 'days'}
            </div>
          </div>
          <ol className="mt-4 grid grid-cols-7 gap-1" aria-label="Last 7 days">
            {week.map((d) => {
              const ok = dayMet(activity[d], goalFor(d, state.goals))
              const isToday = d === today
              const name = new Intl.DateTimeFormat(undefined, {
                weekday: 'short',
                timeZone: 'UTC',
              }).format(new Date(`${d}T12:00:00Z`))
              return (
                <li key={d} className="text-center text-[11px] text-slate-500">
                  <div
                    className={`mx-auto grid h-7 w-7 place-items-center rounded-full border ${ok ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-slate-900' : 'border-slate-300 dark:border-slate-600'}`}
                    title={`${name}: ${ok ? 'goal met' : isToday ? 'not met yet' : 'goal not met'}`}
                  >
                    {ok ? <Icon name="check" className="h-4 w-4" /> : <span className="sr-only">not met</span>}
                  </div>
                  <span aria-hidden="true">{isToday ? 'Today' : name}</span>
                  <span className="sr-only">
                    {isToday ? 'Today' : name}: {ok ? 'goal met' : 'goal not met'}
                  </span>
                </li>
              )
            })}
          </ol>
        </>
      )}
    </section>
  )
}

// ---- Heatmap ----

const CELL = 11
const GAP = 3
const STEP = CELL + GAP
const LEFT = 30
const TOP = 16
/** One hue, light to dark. Level 0 is an empty day. */
const SHADES = [
  'fill-slate-100 dark:fill-slate-800',
  'fill-emerald-200 dark:fill-emerald-900',
  'fill-emerald-400 dark:fill-emerald-700',
  'fill-emerald-600 dark:fill-emerald-500',
  'fill-emerald-800 dark:fill-emerald-300',
]
const SWATCHES = [
  'bg-slate-100 dark:bg-slate-800',
  'bg-emerald-200 dark:bg-emerald-900',
  'bg-emerald-400 dark:bg-emerald-700',
  'bg-emerald-600 dark:bg-emerald-500',
  'bg-emerald-800 dark:bg-emerald-300',
]
const METRICS: Metric[] = ['m', 'q', 'c', 'l']

function describeDay(s: DayStats | undefined): string {
  if (!studied(s)) return 'No study'
  return METRICS.filter((k) => (s?.[k] ?? 0) > 0)
    .map((k) => `${s![k]} ${s![k] === 1 ? METRIC_LABEL[k].one : METRIC_LABEL[k].many}`)
    .join(', ')
}

function Heatmap({ activity, from, today, goals }: { activity: Activity; from: string; today: string; goals: ReturnType<typeof useProgress>['goals'] }) {
  const dates = useDates()
  const goal = goalFor(today, goals)
  // Show what the goal counts, or else whatever was done on the most days.
  const preferred = useMemo<Metric>(() => {
    if (goal.kind !== 'any') return METRIC_OF[goal.kind]
    const days = (k: Metric) => Object.values(activity).filter((s) => (s[k] ?? 0) > 0).length
    return [...METRICS].sort((a, b) => days(b) - days(a))[0]
  }, [goal.kind, activity])
  const [chosen, setChosen] = useState<Metric | null>(null)
  const metric = chosen ?? preferred
  const [hover, setHover] = useState<string | null>(null)
  const [table, setTable] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [table])

  const weeks = Math.floor(daysBetween(from, today) / 7) + 1
  const cells: { day: string; x: number; y: number }[] = []
  for (let i = 0; i <= daysBetween(from, today); i++) {
    const day = addDays(from, i)
    cells.push({
      day,
      x: LEFT + Math.floor(i / 7) * STEP,
      y: TOP + (i % 7) * STEP,
    })
  }
  const months = cells.filter((c, i) => c.day.endsWith('-01') || (i === 0 && Number(c.day.slice(8)) <= 7))
  const width = LEFT + weeks * STEP + 16
  const height = TOP + 7 * STEP
  const monthName = (day: string, long = false) =>
    new Intl.DateTimeFormat(undefined, {
      month: long ? 'long' : 'short',
      year: long ? 'numeric' : undefined,
      timeZone: 'UTC',
    }).format(new Date(`${day}T12:00:00Z`))
  const dayName = (day: string) => dates.date(dayStart(day, dates.tz) + 12 * 3_600_000)
  const year = totals(activity, from, today)
  const t = LEVELS[metric]
  const unit = METRIC_LABEL[metric].many.split(' ')[0]
  const shown = hover ?? today

  const monthly = useMemo(() => {
    const rows: {
      month: string
      days: number
      m: number
      q: number
      c: number
      l: number
    }[] = []
    let d = `${from.slice(0, 7)}-01`
    while (d <= today) {
      const end = addDays(`${addDays(d, 32).slice(0, 7)}-01`, -1)
      const s = totals(activity, d < from ? from : d, end > today ? today : end)
      rows.push({ month: d, days: s.days, m: s.m, q: s.q, c: s.c, l: s.l })
      d = addDays(end, 1)
    }
    return rows.reverse()
  }, [activity, from, today])

  return (
    <section aria-labelledby="heatmap-heading" className="card mt-4 p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="heatmap-heading" className="font-bold">
            Your study year
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            You studied on <strong>{year.days}</strong> of the last {daysBetween(from, today) + 1} days. Darker squares mean more {METRIC_LABEL[metric].many}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm">
            <span className="sr-only">Show</span>
            <select className="input !w-auto" value={metric} onChange={(e) => setChosen(e.target.value as Metric)} aria-label="What the colours show">
              {METRICS.map((k) => (
                <option key={k} value={k}>
                  {METRIC_LABEL[k].title}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn-ghost text-sm" onClick={() => setTable((x) => !x)} aria-pressed={table}>
            <Icon name={table ? 'grid' : 'notes'} className="h-4 w-4" /> {table ? 'Show chart' : 'Show as table'}
          </button>
        </div>
      </div>

      {table ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <caption className="sr-only">Study per month</caption>
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 dark:border-slate-700">
                <th className="py-2 pr-3 font-semibold">Month</th>
                <th className="py-2 pr-3 text-right font-semibold">Days studied</th>
                <th className="py-2 pr-3 text-right font-semibold">Minutes</th>
                <th className="py-2 pr-3 text-right font-semibold">Questions</th>
                <th className="py-2 pr-3 text-right font-semibold">Flashcards</th>
                <th className="py-2 text-right font-semibold">Lessons</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {monthly.map((r) => (
                <tr key={r.month} className="border-b border-slate-100 dark:border-slate-800">
                  <th scope="row" className="py-2 pr-3 text-left font-medium">
                    {monthName(r.month, true)}
                  </th>
                  <td className="py-2 pr-3 text-right">{r.days}</td>
                  <td className="py-2 pr-3 text-right">{r.m}</td>
                  <td className="py-2 pr-3 text-right">{r.q}</td>
                  <td className="py-2 pr-3 text-right">{r.c}</td>
                  <td className="py-2 text-right">{r.l}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div ref={scroller} className="mt-4 overflow-x-auto pb-1">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="block h-auto w-full min-w-[720px]"
              role="img"
              aria-label={`Study heatmap for the last 12 months: ${year.days} days studied. Use "Show as table" for the numbers.`}
              onMouseLeave={() => setHover(null)}
            >
              {months.map((c) => (
                <text key={c.day} x={c.x} y={10} className="fill-slate-500 text-[10px] dark:fill-slate-400">
                  {monthName(c.day)}
                </text>
              ))}
              {['Mon', 'Wed', 'Fri'].map((d, i) => (
                <text key={d} x={0} y={TOP + i * 2 * STEP + CELL - 2} className="fill-slate-500 text-[10px] dark:fill-slate-400">
                  {d}
                </text>
              ))}
              {cells.map((c) => {
                const v = activity[c.day]?.[metric] ?? 0
                const lv = level(v, metric)
                return (
                  <rect
                    key={c.day}
                    x={c.x}
                    y={c.y}
                    width={CELL}
                    height={CELL}
                    rx={2}
                    className={`${SHADES[lv]} ${hover === c.day ? 'stroke-slate-900 dark:stroke-white' : c.day === today ? 'stroke-slate-400' : ''}`}
                    strokeWidth={hover === c.day || c.day === today ? 1.5 : 0}
                    onMouseEnter={() => setHover(c.day)}
                    onClick={() => setHover(c.day)}
                    data-day={c.day}
                    data-level={lv}
                  >
                    <title>{`${dayName(c.day)}: ${describeDay(activity[c.day])}`}</title>
                  </rect>
                )
              })}
            </svg>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
            <p aria-live="polite" className="min-h-[1.25rem]">
              <span className="font-semibold">{shown === today ? 'Today' : dayName(shown)}:</span> {describeDay(activity[shown])}
              {studied(activity[shown]) || shown === today ? (dayMet(activity[shown], goalFor(shown, goals)) ? ' · goal met' : shown === today ? '' : ' · goal not met') : ''}
            </p>
            <div className="flex items-center gap-1" aria-label={`Colour key: none, 1 to ${t[1] - 1}, ${t[1]} to ${t[2] - 1}, ${t[2]} to ${t[3] - 1}, ${t[3]} or more ${unit}`}>
              <span className="mr-1">Less</span>
              {SWATCHES.map((s, i) => (
                <span key={s} className={`h-3 w-3 rounded-sm ${s}`} title={i === 0 ? 'None' : i === 4 ? `${t[3]}+ ${unit}` : `${t[i - 1]}–${t[i] - 1} ${unit}`} />
              ))}
              <span className="ml-1">More</span>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

// ---- Weak topics ----

const RANGES = [
  { id: '7', label: '7 days', days: 7 },
  { id: '30', label: '30 days', days: 30 },
  { id: '90', label: '90 days', days: 90 },
  { id: 'all', label: 'All time', days: null },
] as const
type GroupBy = 'topic' | 'kind' | 'quiz'

function WeakTopics() {
  const data = usePlannerData()
  const dates = useDates()
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('30')
  const [unitId, setUnitId] = useState<string>('')
  const [by, setBy] = useState<GroupBy>('topic')
  const days = RANGES.find((r) => r.id === range)!.days
  // Rounded to the start of a day so the account is not asked again every second.
  const since = days === null ? 0 : dayStart(addDays(dates.today(), -(days - 1)), dates.tz)
  const { stats, loading } = useQuestionStats(since)
  const units = data.units
  const unit = units.find((u) => u.unit.id === unitId) ?? null
  const rows = useMemo(() => groupRows(groupsFor(unit ? [unit] : units, by, !unit), stats), [unit, units, by, stats])
  const answered = rows.reduce((n, r) => n + r.answers, 0)
  const weak = rows.filter((r) => r.weak)
  const untried = rows.filter((r) => r.answers === 0).map((r) => r.label)

  return (
    <section aria-labelledby="weak-heading" className="card mt-4 p-5">
      <h2 id="weak-heading" className="font-bold">
        Topics to work on
      </h2>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        How often you got questions right, weakest first. A group is marked weak when you got under {WEAK_BELOW}% right over at least {MIN_ANSWERS} answers.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Time range" className="flex max-w-full flex-wrap rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={range === r.id}
              onClick={() => setRange(r.id)}
              className={`whitespace-nowrap rounded-lg px-2 py-1 text-sm font-semibold sm:px-3 ${range === r.id ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-600 dark:text-slate-300'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <select className="input !w-auto max-w-full" value={unitId} onChange={(e) => setUnitId(e.target.value)} aria-label="Unit for topics">
          <option value="">All units</option>
          {units.map((u) => (
            <option key={u.unit.id} value={u.unit.id}>
              {u.unit.code} {u.unit.name}
            </option>
          ))}
        </select>
        <select className="input !w-auto" value={by} onChange={(e) => setBy(e.target.value as GroupBy)} aria-label="Group by">
          <option value="topic">By {unit ? unit.unit.periodLabel.toLowerCase() : 'topic or week'}</option>
          <option value="kind">By type of question</option>
          <option value="quiz">By quiz</option>
        </select>
      </div>

      {data.error ? (
        <div className="mt-4">
          <ErrorState message="The course list could not be loaded." />
        </div>
      ) : data.loading || loading ? (
        <div className="mt-4">
          <LoadingState />
        </div>
      ) : answered === 0 ? (
        <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          No answers in this time range yet. Practise some questions and your strong and weak topics will show here.
        </p>
      ) : (
        <>
          <p className="mt-4 text-sm" aria-live="polite">
            {weak.length ? (
              <>
                <strong>{weak.length}</strong> {weak.length === 1 ? 'group needs' : 'groups need'} more practice, from {answered} answers.
              </>
            ) : (
              <>No weak groups from {answered} answers. Keep it up.</>
            )}
          </p>
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {rows
              .filter((r) => r.answers > 0)
              .map((r) => (
                <WeakRow key={r.id} r={r} practice={practiceLink(r, units)} />
              ))}
          </ul>
          {untried.length > 0 && (
            <p className="mt-3 text-xs text-slate-500">
              Not tried yet in this range: {untried.slice(0, 6).join(', ')}
              {untried.length > 6 ? `, and ${untried.length - 6} more` : ''}.
            </p>
          )}
        </>
      )}
    </section>
  )
}

function WeakRow({ r, practice }: { r: GroupRow; practice: string | null }) {
  const acc = r.accuracy ?? 0
  return (
    <li className="grid gap-2 py-3 sm:grid-cols-[minmax(0,18rem)_1fr_auto] sm:items-center sm:gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{r.label}</span>
          {r.weak && (
            <Badge tone="rose">
              <Icon name="alert" className="h-3 w-3" /> Weak
            </Badge>
          )}
        </div>
        <div className="text-xs text-slate-500">
          {r.right} of {r.answers} answers right · {r.questionsTried} of {r.questionsTotal} questions tried
          {r.answers < MIN_ANSWERS ? ' · too few answers to judge' : ''}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="img" aria-label={`${acc}% right`}>
          <div className={`h-full rounded-full ${r.weak ? 'bg-slate-500 dark:bg-slate-400' : 'bg-emerald-600 dark:bg-emerald-500'}`} style={{ width: `${Math.max(acc, 2)}%` }} />
        </div>
        <span className="w-11 text-right text-sm font-bold tabular-nums">{acc}%</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {practice && (
          <Link to={practice} className="btn-soft !px-3 !py-1 text-xs">
            Practise {r.wrongKeys.length} wrong
          </Link>
        )}
        {r.revise && (
          <Link to={r.revise} className="btn-ghost !px-3 !py-1 text-xs">
            Revise
          </Link>
        )}
      </div>
    </li>
  )
}

/** Retry the questions last answered wrong; only possible within one unit. */
function practiceLink(r: GroupRow, units: UnitPlanData[]): string | null {
  if (!r.wrongKeys.length) return null
  const unitIds = new Set(r.wrongKeys.map((k) => k.split('.')[0]))
  if (unitIds.size !== 1) return null
  const u = units.find((x) => x.unit.id === [...unitIds][0])
  return u ? `/units/${u.unit.slug}/practice?keys=${r.wrongKeys.slice(0, 50).join(',')}&mode=retry` : null
}

function groupsFor(units: UnitPlanData[], by: GroupBy, prefix: boolean): GroupDef[] {
  const out: GroupDef[] = []
  const name = (u: UnitPlanData, s: string) => (prefix ? `${u.unit.code} ${s}` : s)
  for (const u of units) {
    const base = `/units/${u.unit.slug}`
    if (by === 'topic') {
      for (const w of u.weeks)
        out.push({
          id: `${u.unit.id}.w${w.number}`,
          label: name(u, `${periodName(u.unit, w)}: ${w.shortTitle}`),
          revise: `${base}/weeks/${w.number}`,
          keys: u.questionMeta.filter((q) => q.week === w.number).map((q) => q.key),
        })
    } else if (by === 'quiz') {
      for (const q of u.quizzes)
        out.push({
          id: `${u.unit.id}.${q.id}`,
          label: name(u, q.title),
          revise: `${base}/quiz`,
          keys: u.questionMeta.filter((x) => q.weekNumbers.includes(x.week)).map((x) => x.key),
        })
    } else {
      for (const k of Object.keys(KIND_LABEL)) {
        const keys = u.questionMeta.filter((q) => q.kind === k).map((q) => q.key)
        if (keys.length)
          out.push({
            id: `${u.unit.id}.${k}`,
            label: name(u, KIND_LABEL[k]),
            revise: null,
            keys,
          })
      }
    }
  }
  return out
}
