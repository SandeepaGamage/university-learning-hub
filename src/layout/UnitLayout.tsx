import { useEffect, useRef } from 'react'
import { periodMark } from '@/content/period'
import { NavLink, Outlet, useLocation, useParams } from 'react-router-dom'
import { useUnit, useWeeks } from '@/data/hooks'
import { accentVars } from '@/design/accents'
import { ErrorState, LoadingState } from '@/components/ui'
import { Icon, type IconName } from '@/components/Icon'
import { NotFound } from '@/pages/NotFound'

const TOOLS: [string, IconName, string][] = [
  ['quiz', 'quiz', 'Quiz practice'],
  ['flashcards', 'cards', 'Flashcards'],
  ['glossary', 'abc', 'Glossary'],
  ['formulas', 'sigma', 'Formulas'],
  ['compare', 'compare', 'Comparisons'],
  ['revision', 'notes', 'Revision'],
  ['search', 'search', 'Search'],
  ['coverage', 'layers', 'Coverage'],
]

const link = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium lg:min-h-0 transition ${isActive ? 'bg-accent-50 text-accent-700 dark:bg-white/15 dark:text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`

export function UnitLayout() {
  const { slug } = useParams()
  const unit = useUnit(slug)
  const weeks = useWeeks(unit.data?.id)
  const { pathname } = useLocation()
  const tabs = useRef<HTMLElement>(null)

  // On phones the sections are one sideways strip: bring the open section into view.
  useEffect(() => {
    const strip = tabs.current
    const active = strip?.querySelector<HTMLElement>('[aria-current="page"]')
    if (strip && active) strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2
  }, [pathname, weeks.data])

  if (unit.isLoading) return <Page><LoadingState /></Page>
  if (unit.isError) return <Page><ErrorState message="This unit could not be loaded." onRetry={() => unit.refetch()} /></Page>
  if (!unit.data) return <NotFound />
  const u = unit.data

  return (
    <div style={accentVars(u.accent)}>
      <div data-unit-grid className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:py-8">
        <aside data-chrome className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <div className="mb-3 hidden lg:block">
            <div className="text-xs font-bold uppercase tracking-wider text-accent-600 dark:text-accent-400">{u.code}</div>
            <div className="font-bold leading-snug">{u.name}</div>
          </div>
          <nav ref={tabs} aria-label={`${u.code} sections`} className="card relative flex gap-1 overflow-x-auto p-1.5 lg:flex-col lg:overflow-visible">
            <NavLink end to={`/units/${u.slug}`} className={link}>
              <Icon name="home" className="h-4 w-4 shrink-0" /> <span className="whitespace-nowrap">Overview</span>
            </NavLink>
            {weeks.data?.map((w) => (
              <NavLink key={w.id} to={`/units/${u.slug}/weeks/${w.number}`} className={link}>
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-slate-100 text-[11px] font-bold dark:bg-slate-800">{periodMark(w)}</span>
                <span className="whitespace-nowrap lg:whitespace-normal">{w.shortTitle}</span>
              </NavLink>
            ))}
            <div className="mx-2 my-1 hidden border-t border-slate-200 dark:border-slate-800 lg:block" />
            <div className="hidden px-3 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 lg:block">Study tools</div>
            {TOOLS.map(([path, icon, label]) => (
              <NavLink key={path} to={`/units/${u.slug}/${path}`} className={link}>
                <Icon name={icon} className="h-4 w-4 shrink-0" /> <span className="whitespace-nowrap">{path === 'formulas' && u.id !== 'eco100' && u.id !== 'acc100' ? 'Frameworks' : label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="min-w-0">
          <Outlet context={u} />
        </main>
      </div>
    </div>
  )
}

function Page({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</div>
}
