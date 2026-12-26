import { Link } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import type { LessonSummary, Unit } from '@/content/schema/structure'
import { contentRepo, useUnits } from '@/data/hooks'
import { accentVars } from '@/design/accents'
import { renderInline } from '@/content/inline'
import { EmptyState, ErrorState, LoadingState, PageHeader, ProgressRing } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { useProgress } from '@/features/progress/store'
import { useAuth } from '@/features/auth/auth'
import { useInstall } from '@/lib/install'
import { useDates, usePreferences } from '@/features/preferences/preferences'
import { useStudyCards } from '@/features/review/useStudyCards'
import { dueSummary, remaining } from '@/features/review/deck'
import { addDays, daysBetween } from '@/lib/dates'
import { UNIT_WORD, currentStreak, goalFor, goalProgress, yearRange } from '@/features/insights/activity'
import { useActivity } from '@/features/insights/useInsights'
import { Reminders } from '@/features/reminders/Reminders'
import { BadgeCard, NewBadges } from '@/features/achievements/Badges'

type Found = LessonSummary & { unit: Unit }

export function HubDashboard() {
  const units = useUnits()
  const list = units.data ?? []
  const lessonQs = useQueries({ queries: list.map((u) => ({ queryKey: ['lessons', u.id], queryFn: () => contentRepo.listLessons(u.id) })) })
  const state = useProgress()
  const { configured, session, profile } = useAuth()
  const { installed } = useInstall()
  const dates = useDates()
  const dayStart = dates.startOfToday()
  const { newCardsPerDay } = usePreferences()
  const study = useStudyCards()
  const today = dates.today()
  const cardsLeft = study.loading ? null : remaining(dueSummary(study.cards, state, { now: Date.now(), today, endOfToday: dates.dayStart(addDays(today, 1)), newLimit: newCardsPerDay }))
  const focusToday = Math.round(state.focus.filter((f) => f.startedAt >= dayStart).reduce((n, f) => n + f.focusedSeconds, 0) / 60)

  const byKey = new Map<string, Found>()
  lessonQs.forEach((q, i) => q.data?.forEach((l) => byKey.set(l.key, { ...l, unit: list[i] })))
  const recent = Object.entries(state.lessons)
    .sort(([, a], [, b]) => b.lastOpened - a.lastOpened)
    .map(([k]) => byKey.get(k))
    .filter((x): x is Found => !!x)
    .slice(0, 4)
  const bookmarks = Object.entries(state.bookmarks)
    .sort(([, a], [, b]) => b - a)
    .map(([k]) => byKey.get(k))
    .filter((x): x is Found => !!x)
    .slice(0, 5)
  const attempts = state.attempts.slice(0, 5)
  const unitById = new Map(list.map((u) => [u.id, u]))
  const comingUp = Object.entries(state.assessments)
    .map(([id, a]) => ({ id, a, days: daysBetween(today, dates.dayKey(a.due)) }))
    .filter((x) => !x.a.completed && x.days >= 0)
    .sort((x, y) => x.a.due - y.a.due)
    .slice(0, 3)
  const planToday = Object.values(state.plan).filter((p) => p.day === today)
  const planLeft = planToday.filter((p) => p.status === 'todo')
  const [from, to] = yearRange(today)
  const { activity } = useActivity(from, to)
  const goal = goalFor(today, state.goals)
  const streak = currentStreak(activity, state.goals, today)
  const [goalDone, goalNeed] = goalProgress(activity[today], goal)

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader
        eyebrow="Dashboard"
        title={profile?.display_name ? `Welcome back, ${profile.display_name}` : 'Welcome to your Learning Hub'}
        actions={
          <>
            {!installed && (
              <Link to="/install" className="btn-soft">
                <Icon name="download" className="h-4 w-4" /> Download to your device
              </Link>
            )}
            <Link to="/review" className="btn-soft">
              <Icon name="cards" className="h-4 w-4" /> {cardsLeft === null ? 'Flashcard review' : cardsLeft ? `Review ${cardsLeft} flashcards` : 'Flashcards done today'}
            </Link>
            <Link to="/focus" className="btn-soft">
              <Icon name="clock" className="h-4 w-4" /> Focus timer · {focusToday} min today
            </Link>
          </>
        }
      >
        {session
          ? 'All your units in one place. Your progress is saved to your account, so it follows you to every device.'
          : configured
            ? 'All your units in one place. Your progress is saved on this device. Sign in to keep it on every device.'
            : 'All your units in one place. Your progress is saved on this device.'}
      </PageHeader>

      <Reminders
        today={today}
        input={{
          cardsLeft,
          assessments: Object.entries(state.assessments)
            .filter(([, a]) => !a.completed)
            .map(([id, a]) => ({ id, title: a.title, unitCode: unitById.get(a.unit)?.code ?? a.unit, days: daysBetween(today, dates.dayKey(a.due)) })),
          goalMet: goalDone >= goalNeed,
          hour: Math.floor((Date.now() - dayStart) / 3_600_000),
        }}
      />

      <NewBadges />

      <section aria-label="Coming up" className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/progress" className="card flex items-center gap-3 p-4 transition hover:shadow-md">
            <Icon name="flame" className={`h-9 w-9 shrink-0 ${streak ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'}`} />
            <div className="min-w-0">
              <div className="font-bold">{streak} day streak</div>
              <div className="flex items-center gap-1 text-xs text-slate-500">
                {goalDone >= goalNeed ? (
                  <>
                    <Icon name="check" className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Today's goal met
                  </>
                ) : goal.kind === 'any' ? (
                  'Study something today to keep it going'
                ) : (
                  `Today: ${goalDone} of ${goalNeed} ${UNIT_WORD[goal.kind]}`
                )}
              </div>
            </div>
          </Link>
          <BadgeCard />
          {comingUp.map(({ id, a, days }) => {
            const u = unitById.get(a.unit)
            return (
              <Link key={id} to="/planner" style={u ? accentVars(u.accent) : undefined} className="card flex items-center gap-3 p-4 transition hover:shadow-md">
                <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-center ${days <= 3 ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' : 'bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200'}`}>
                  <div>
                    <div className="text-lg font-extrabold leading-none tabular-nums">{days}</div>
                    <div className="text-[11px] font-semibold">{days === 1 ? 'day' : 'days'}</div>
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-accent-700 dark:text-accent-300">{u?.code ?? a.unit}</div>
                  <div className="truncate font-bold">{a.title}</div>
                  <div className="text-xs text-slate-500">{days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : dates.date(a.due)}</div>
                </div>
              </Link>
            )
          })}
          {planToday.length > 0 && (
            <Link to="/planner" className="card flex items-center gap-3 p-4 transition hover:shadow-md">
              <Icon name="target" className="h-8 w-8 shrink-0 text-accent-600 dark:text-accent-400" />
              <div>
                <div className="font-bold">{planLeft.length ? `${planLeft.length} study ${planLeft.length === 1 ? 'task' : 'tasks'} today` : 'Today\'s plan is done'}</div>
                <div className="text-xs text-slate-500">{planLeft.length ? `About ${planLeft.reduce((n, p) => n + p.minutes, 0)} minutes` : 'Nice work'}</div>
              </div>
            </Link>
          )}
        </section>

      <section aria-labelledby="units-heading">
        <h2 id="units-heading" className="mb-4 text-lg font-bold">
          Your units
        </h2>
        {units.isLoading && <LoadingState label="Loading units" />}
        {units.isError && <ErrorState message="Your units could not be loaded." onRetry={() => units.refetch()} />}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {list.map((u, i) => {
            const ls = lessonQs[i]?.data ?? []
            const done = ls.filter((l) => state.lessons[l.key]?.status === 'completed').length
            const pct = ls.length ? Math.round((done / ls.length) * 100) : 0
            return (
              <Link
                key={u.id}
                to={`/units/${u.slug}`}
                style={accentVars(u.accent)}
                className="card group flex flex-col overflow-hidden transition hover:border-black dark:hover:border-white"
              >
                <div className="flex items-start justify-between gap-3 px-5 pt-5">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{u.code}</div>
                    <div className="mt-0.5 text-lg font-bold leading-snug">{u.name}</div>
                  </div>
                  <ProgressRing value={pct} size={52} stroke={5} label={`${pct}%`} />
                </div>
                <div className="flex flex-1 flex-col px-5 pb-5 pt-3">
                  <p className="text-sm leading-6 text-slate-600 dark:text-slate-400">{u.description}</p>
                  <MiniPath lessons={ls} isDone={(key) => state.lessons[key]?.status === 'completed'} />
                  <div className="mt-4 flex items-center justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-400">
                      {done}/{ls.length} lessons
                    </span>
                    <span className="flex items-center gap-1 font-semibold group-hover:gap-2">
                      Open <Icon name="chevron" className="h-4 w-4 transition-all" />
                    </span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        <Panel icon="clock" title="Continue learning" more={{ to: '/progress', label: 'My progress' }}>
          {recent.length ? (
            <ul className="space-y-2">
              {recent.map((l) => (
                <LessonLink key={l.key} l={l} extra={state.lessons[l.key]?.status === 'completed' ? 'Completed' : 'In progress'} />
              ))}
            </ul>
          ) : (
            <Empty>Lessons you open will appear here.</Empty>
          )}
        </Panel>
        <Panel icon="trophy" title="Recent quiz practice" more={{ to: '/progress#weak-heading', label: 'Weak topics' }}>
          {attempts.length ? (
            <ul className="space-y-2">
              {attempts.map((a) => {
                const u = unitById.get(a.unitId)
                const pct = a.total ? Math.round((a.score / a.total) * 100) : 0
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{a.title}</span>
                      <span className="text-xs text-slate-500">
                        {u?.code} · {dates.date(a.finishedAt)}
                      </span>
                    </span>
                    <span className={`shrink-0 font-bold ${pct >= 65 ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {a.score}/{a.total}
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <Empty>Finish a practice set and your scores will appear here.</Empty>
          )}
        </Panel>
        <Panel icon="bookmark" title="Bookmarks" more={{ to: '/library?tab=saved', label: 'All saved' }}>
          {bookmarks.length ? (
            <ul className="space-y-2">
              {bookmarks.map((l) => (
                <LessonLink key={l.key} l={l} />
              ))}
            </ul>
          ) : (
            <Empty>Use the Bookmark button on any lesson to save it here.</Empty>
          )}
        </Panel>
      </div>
      {list.length === 0 && !units.isLoading && !units.isError && <EmptyState title="No units yet" />}
    </div>
  )
}

function Panel({ icon, title, more, children }: { icon: 'clock' | 'trophy' | 'bookmark'; title: string; more?: { to: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="card p-5" aria-label={title}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Icon name={icon} className="h-5 w-5 text-accent-600 dark:text-accent-400" /> {title}
        </h2>
        {more && (
          <Link to={more.to} className="text-xs font-semibold text-accent-700 hover:underline dark:text-accent-300">
            {more.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

/** One dot per week or topic: filled when every lesson in it is done, half-filled once started. */
function MiniPath({ lessons, isDone }: { lessons: { key: string; weekId: string }[]; isDone: (key: string) => boolean }) {
  const weeks: string[] = []
  for (const l of lessons) if (!weeks.includes(l.weekId)) weeks.push(l.weekId)
  if (!weeks.length) return null
  return (
    <div className="mt-auto flex items-center pt-4" aria-hidden="true">
      {weeks.map((w, i) => {
        const ls = lessons.filter((l) => l.weekId === w)
        const n = ls.filter((l) => isDone(l.key)).length
        const dot = n === ls.length ? 'bg-black dark:bg-white' : n > 0 ? 'bg-slate-400 dark:bg-slate-500' : 'border-2 border-slate-300 dark:border-slate-700'
        return (
          <span key={w} className="flex flex-1 items-center last:flex-none">
            <span className={`h-3 w-3 shrink-0 rounded-full ${dot}`} />
            {i < weeks.length - 1 && <span className="h-px flex-1 bg-slate-300 dark:bg-slate-700" />}
          </span>
        )
      })}
    </div>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-slate-500">{children}</p>
}

function LessonLink({ l, extra }: { l: Found; extra?: string }) {
  return (
    <li style={accentVars(l.unit.accent)}>
      <Link to={`/units/${l.unit.slug}/lessons/${l.key}`} className="block rounded-lg px-2 py-1.5 text-sm transition hover:bg-slate-100 dark:hover:bg-slate-800">
        <span className="block font-medium">{renderInline(l.title)}</span>
        <span className="text-xs text-slate-500">
          <span className="font-semibold text-accent-700 dark:text-accent-300">{l.unit.code}</span>
          {extra && ` · ${extra}`}
        </span>
      </Link>
    </li>
  )
}
