import { useEffect, useId, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { accentVars } from '@/design/accents'
import type { Unit } from '@/content/schema/structure'
import { useAuth } from '@/features/auth/auth'

/** Main sections of the app. New sections are added here as they are built. */
export const SECTIONS: { to: string; label: string; icon: IconName; hint: string }[] = [
  { to: '/', label: 'Dashboard', icon: 'home', hint: 'Your units and recent study' },
  { to: '/progress', label: 'My progress', icon: 'chart', hint: 'Daily goal, streak and weak topics' },
  { to: '/planner', label: 'Planner', icon: 'flag', hint: 'Assessment dates and your study plan' },
  { to: '/review', label: 'Flashcard review', icon: 'cards', hint: 'Cards due today, all units' },
  { to: '/review/decks', label: 'My flashcard decks', icon: 'layers', hint: 'Make your own cards' },
  { to: '/library', label: 'My Resources', icon: 'bookmark', hint: 'Notes, saved items, links and collections' },
  { to: '/notes', label: 'My notes', icon: 'notes', hint: 'Your notes and lesson highlights' },
  { to: '/focus', label: 'Focus timer', icon: 'clock', hint: 'Timed study sessions' },
  { to: '/break', label: 'Break Room', icon: 'puzzle', hint: 'Short games for a study break' },
  { to: '/settings', label: 'Settings', icon: 'settings', hint: 'Theme, reading, reminders and dates' },
  { to: '/account', label: 'Account', icon: 'user', hint: 'Profile, password, your data, sign out' },
]

/** The menu button in the top bar: every section, plus the units (the unit tabs are hidden on phones). */
export function MainMenu({ units }: { units?: Unit[] }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  const { profile } = useAuth()

  useEffect(() => {
    setOpen(false)
  }, [pathname])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onClick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${isActive ? 'bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`

  return (
    <div ref={box} className="relative">
      <button ref={button} type="button" className="btn-ghost !px-2.5" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <Icon name={open ? 'x' : 'menu'} />
        <span className="hidden text-sm font-semibold sm:inline" aria-hidden="true">
          Menu
        </span>
      </button>
      {open && (
        <nav id={id} aria-label="Main menu" className="card absolute right-0 top-full z-40 mt-2 max-h-[calc(100vh-5rem)] w-80 max-w-[calc(100vw-2rem)] animate-fadeUp overflow-y-auto p-2 shadow-lg">
          <ul>
            {SECTIONS.map((s) => (
              <li key={s.to}>
                <NavLink to={s.to} end={s.to === '/' || s.to === '/review'} className={link}>
                  <Icon name={s.icon} className="h-5 w-5 shrink-0 text-accent-600 dark:text-accent-400" />
                  <span>
                    <span className="block font-semibold">{s.label}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{s.hint}</span>
                  </span>
                </NavLink>
              </li>
            ))}
            {profile?.role === 'admin' && (
              <li>
                <NavLink to="/admin" className={link}>
                  <Icon name="flag" className="h-5 w-5 shrink-0 text-accent-600 dark:text-accent-400" />
                  <span>
                    <span className="block font-semibold">Review content</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">Admin: check and publish releases</span>
                  </span>
                </NavLink>
              </li>
            )}
          </ul>
          {!!units?.length && (
            <>
              <div className="mx-3 mb-1 mt-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Your units</div>
              <ul>
                {units.map((u) => (
                  <li key={u.id} style={accentVars(u.accent)}>
                    <NavLink to={`/units/${u.slug}`} className={link}>
                      <span className="w-14 shrink-0 font-bold text-accent-700 dark:text-accent-300">{u.code}</span>
                      <span className="truncate">{u.name}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </nav>
      )}
    </div>
  )
}
