import { useEffect } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { preferences, useApplyTheme, usePreferences } from '@/features/preferences/preferences'
import { useApplyReading } from '@/features/preferences/reading'
import { usePreferencesSync } from '@/features/preferences/sync'
import { MainMenu } from './MainMenu'
import { contentFromDatabase, contentRepo, useUnits } from '@/data/hooks'
import { accentVars } from '@/design/accents'
import { useAuth } from '@/features/auth/auth'
import { useSyncEngine, useSyncStatus } from '@/features/sync/sync'
import { useDailyOfflineSave } from '@/features/offline/offline'
import { chime, focus, formatClock, remainingSeconds, useFocusTimer, useNow } from '@/features/focus/timer'
import { useOnline } from '@/lib/online'
import { UpdatePrompt } from '@/lib/pwa'
import { promptInstall, useInstall } from '@/lib/install'

export function AppShell() {
  const dark = useApplyTheme()
  useApplyReading(usePreferences())
  const auth = useAuth()
  useSyncEngine(auth.client, !!auth.session)
  usePreferencesSync(auth.client, auth.session?.user.id ?? null)
  useDailyOfflineSave(contentRepo, contentFromDatabase && !!auth.session)
  const { data } = useUnits()
  // Where accounts are on, unit names are only shown to signed-in students.
  const units = !auth.configured || auth.session ? data : undefined
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <header data-chrome className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2 font-extrabold tracking-tight">
            <img src="/favicon.svg" alt="" className="h-7 w-7 shrink-0" />
            <span className="hidden sm:inline">University Learning Hub</span>
            <span className="truncate sm:hidden">Learning Hub</span>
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
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button type="button" onClick={() => preferences.update({ theme: dark ? 'light' : 'dark' })} className="btn-ghost !px-2.5 max-sm:!hidden" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
              <Icon name={dark ? 'sun' : 'moon'} />
            </button>
            <InstallButton />
            <AdminLink />
            <FocusChip />
            <AccountButton />
            {(!auth.configured || auth.session) && <MainMenu units={units} />}
          </div>
        </div>
      </header>
      <div data-chrome>
        <StatusBanners />
      </div>
      <div id="main" className="flex-1">
        <Outlet />
      </div>
      <footer data-chrome className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        University Learning Hub · Study notes built from your lecture materials. Lecture content and extra explanations are always labelled.
      </footer>
    </div>
  )
}

function FocusChip() {
  const t = useFocusTimer()
  const now = useNow(!!t?.runningSince)
  const left = t ? remainingSeconds(t, now) : 0
  useEffect(() => {
    if (t && focus.tick(now)) chime()
  }, [t, now])
  useEffect(() => {
    const base = 'University Learning Hub'
    document.title = t ? `${formatClock(left)} ${t.runningSince ? '' : '(paused) '}· ${base}` : base
  }, [t, left])
  return (
    <Link
      to="/focus"
      className={`btn-ghost !px-2.5 ${t ? 'font-mono font-bold tabular-nums text-accent-700 dark:text-accent-300' : ''}`}
      aria-label={t ? `Focus timer: ${formatClock(left)} left${t.runningSince ? '' : ', paused'}` : 'Focus timer'}
    >
      <Icon name="clock" />
      {t && <span>{formatClock(left)}</span>}
    </Link>
  )
}

/** "Install app": one click where the browser allows it, otherwise the step-by-step guide. Hidden once installed. */
function InstallButton() {
  const { canPrompt, installed } = useInstall()
  const navigate = useNavigate()
  if (installed) return null
  return (
    <button
      type="button"
      className="btn-ghost !px-2.5"
      aria-label="Install the app on this device"
      title="Install the app on this device"
      onClick={async () => {
        if (!canPrompt || !(await promptInstall())) navigate('/install')
      }}
    >
      <Icon name="download" />
      <span className="hidden text-sm font-semibold lg:inline">Install app</span>
    </button>
  )
}

function AccountButton() {
  const { configured, session, profile } = useAuth()
  const sync = useSyncStatus()
  const initial = (profile?.display_name || session?.user.email || '?').trim()[0]?.toUpperCase()
  return (
    <Link to="/account" className="btn-ghost relative !px-2.5" aria-label={session ? 'Your account' : 'Sign in'}>
      {session ? (
        <span className="grid h-6 w-6 place-items-center rounded-full bg-accent-600 text-xs font-bold text-white">{initial}</span>
      ) : (
        <>
          <Icon name="user" />
          {configured && <span className="hidden text-sm font-semibold sm:inline">Sign in</span>}
        </>
      )}
      {session && sync.state !== 'idle' && (
        <span className={`absolute right-1 top-1 h-2 w-2 rounded-full ${sync.state === 'syncing' ? 'bg-sky-500' : sync.state === 'offline' ? 'bg-amber-500' : 'bg-rose-500'}`} aria-hidden="true" />
      )}
    </Link>
  )
}

function StatusBanners() {
  const online = useOnline()
  return (
    <>
      {!online && (
        <div role="status" className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1.5 text-center text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
          <Icon name="offline" className="h-4 w-4" /> You are offline. Lessons you have opened before still work, and your progress is saved on this device.
        </div>
      )}
      <UpdatePrompt />
    </>
  )
}

function AdminLink() {
  const { profile } = useAuth()
  if (profile?.role !== 'admin') return null
  return (
    <NavLink to="/admin" className={({ isActive }) => `btn-ghost !px-2.5 text-sm font-semibold max-sm:!hidden ${isActive ? 'text-accent-700 dark:text-accent-300' : ''}`}>
      Review
    </NavLink>
  )
}
