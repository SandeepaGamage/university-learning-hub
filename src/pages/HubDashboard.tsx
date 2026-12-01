import { Link } from 'react-router-dom'
import { useUnits } from '@/data/hooks'
import { accentVars } from '@/design/accents'
import { Badge, ErrorState, LoadingState, PageHeader, ProgressRing } from '@/components/ui'
import { Icon } from '@/components/Icon'

export function HubDashboard() {
  const units = useUnits()
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Dashboard" title="Welcome to your Learning Hub">
        All your units in one place. Pick a unit to continue learning. Progress tracking, quiz history and bookmarks will appear here once accounts are switched on.
      </PageHeader>

      <section aria-labelledby="units-heading">
        <h2 id="units-heading" className="mb-4 text-lg font-bold">
          Your units
        </h2>
        {units.isLoading && <LoadingState label="Loading units" />}
        {units.isError && <ErrorState message="Your units could not be loaded." onRetry={() => units.refetch()} />}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {units.data?.map((u) => (
            <Link
              key={u.id}
              to={`/units/${u.slug}`}
              style={accentVars(u.accent)}
              className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="bg-gradient-to-br from-accent-600 to-accent-800 px-5 py-4 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-white/80">{u.code}</div>
                    <div className="mt-0.5 text-lg font-bold leading-snug">{u.name}</div>
                  </div>
                  <ProgressRing value={0} size={52} stroke={6} onDark label="0%" />
                </div>
              </div>
              <div className="flex flex-1 flex-col px-5 py-4">
                <p className="text-sm leading-6 text-slate-600 dark:text-slate-400">{u.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <Badge tone="accent">5 {u.periodLabel.toLowerCase()}s</Badge>
                  <span className="flex items-center gap-1 text-sm font-semibold text-accent-700 group-hover:gap-2 dark:text-accent-300">
                    Open <Icon name="chevron" className="h-4 w-4 transition-all" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-4 md:grid-cols-3" aria-label="Coming soon">
        {[
          ['clock', 'Continue learning', 'Your most recent lessons, synced across your devices.'],
          ['trophy', 'Quiz performance', 'Scores and readiness for every Quiz 1 and Quiz 2.'],
          ['bookmark', 'Bookmarks & focus time', 'Saved lessons and study minutes from the focus timer.'],
        ].map(([icon, title, text]) => (
          <div key={title} className="card p-5">
            <div className="flex items-center gap-2 font-bold">
              <Icon name={icon as 'clock'} className="h-5 w-5 text-accent-600 dark:text-accent-400" /> {title}
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{text}</p>
            <Badge className="mt-3">Arrives with accounts</Badge>
          </div>
        ))}
      </section>
    </div>
  )
}
