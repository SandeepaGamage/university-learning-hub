import { Link, NavLink, Outlet } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { useTheme } from '@/lib/theme'
import { useUnits } from '@/data/hooks'
import { accentVars } from '@/design/accents'

export function AppShell() {
  const [dark, toggle] = useTheme()
  const { data: units } = useUnits()
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-extrabold tracking-tight">
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            <span className="hidden sm:inline">University Learning Hub</span>
            <span className="sm:hidden">Learning Hub</span>
          </Link>
          <nav aria-label="Units" className="ml-2 hidden flex-1 items-center gap-1 overflow-x-auto md:flex">
            {units?.map((u) => (
              <NavLink
                key={u.id}
                to={`/units/${u.slug}`}
                style={accentVars(u.accent)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-semibold transition ${isActive ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`
                }
              >
                {u.code}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button type="button" onClick={toggle} className="btn-ghost !px-2.5" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
              <Icon name={dark ? 'sun' : 'moon'} />
            </button>
            <span className="btn-ghost cursor-default !px-2.5 opacity-60" title="Accounts arrive in Phase 6">
              <Icon name="user" />
              <span className="sr-only">Sign in (coming soon)</span>
            </span>
          </div>
        </div>
      </header>
      <div id="main" className="flex-1">
        <Outlet />
      </div>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        University Learning Hub · Study notes built from your lecture materials. Lecture content and extra explanations are always labelled.
      </footer>
    </div>
  )
}
