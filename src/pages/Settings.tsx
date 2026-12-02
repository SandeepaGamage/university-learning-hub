import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { PageHeader } from '@/components/ui'
import { Icon, type IconName } from '@/components/Icon'
import { useAuth } from '@/features/auth/auth'
import { datesFor, preferences, useStoredPreferences, type Preferences, type Theme } from '@/features/preferences/preferences'
import { allTimeZones, deviceTimeZone } from '@/lib/dates'
import { useOnline } from '@/lib/online'
import { alertsSupported } from '@/features/reminders/reminders'
import { EmailSettingsPanel } from '@/features/email/EmailSettings'

/** Settings: appearance and regional preferences. Saved on this device and to the student's account. */
export function Settings() {
  const stored = useStoredPreferences()
  const p = stored.prefs
  const set = (patch: Partial<Preferences>) => preferences.update(patch)
  const [confirmReset, setConfirmReset] = useState(false)
  const { hash } = useLocation()
  // Links such as /settings#notifications open at that section.
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView?.()
  }, [hash])

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Settings" title="Settings">
        Choose how the Learning Hub looks, how comfortable it is to read, how it shows dates and times, and which reminders you see or get by email. Changes apply straight away.
      </PageHeader>
      <SaveStatus dirty={stored.dirty} />

      <Section icon="sun" title="Appearance" id="appearance">
        <Choice<Theme>
          legend="Theme"
          value={p.theme}
          onChange={(theme) => set({ theme })}
          options={[
            { value: 'light', label: 'Light', hint: 'Dark text on a light background' },
            { value: 'dark', label: 'Dark', hint: 'Light text on a dark background, easier at night' },
            { value: 'system', label: 'System default', hint: "Follows your device's light or dark setting" },
          ]}
        />
      </Section>

      <Section icon="book" title="Reading comfort" id="reading">
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">Make lessons easier on your eyes. Text size, font and contrast apply to the whole site; spacing and width apply to lesson text.</p>
        <div className="grid gap-5">
          <Segmented<Preferences['textSize']>
            legend="Text size"
            value={p.textSize}
            onChange={(textSize) => set({ textSize })}
            options={[
              { value: 'small', label: 'Small' },
              { value: 'normal', label: 'Normal' },
              { value: 'large', label: 'Large' },
              { value: 'xlarge', label: 'Extra large' },
            ]}
          />
          <Choice<Preferences['font']>
            legend="Font"
            value={p.font}
            onChange={(font) => set({ font })}
            options={[
              { value: 'default', label: 'Standard (Inter)', hint: 'Clean and compact' },
              { value: 'serif', label: 'Book style (Source Serif)', hint: 'Like a printed textbook' },
              { value: 'legible', label: 'Extra-clear letters (Atkinson Hyperlegible)', hint: 'Letters like I, l and 1 are easy to tell apart' },
              { value: 'dyslexic', label: 'Dyslexia-friendly (OpenDyslexic)', hint: 'Heavier letter bottoms and wider spacing; some readers with dyslexia find it easier' },
            ]}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <Segmented<Preferences['lineSpacing']>
              legend="Line spacing"
              value={p.lineSpacing}
              onChange={(lineSpacing) => set({ lineSpacing })}
              options={[
                { value: 'compact', label: 'Tight' },
                { value: 'normal', label: 'Normal' },
                { value: 'relaxed', label: 'Roomy' },
                { value: 'loose', label: 'Extra' },
              ]}
            />
            <Segmented<Preferences['readingWidth']>
              legend="Lesson width"
              value={p.readingWidth}
              onChange={(readingWidth) => set({ readingWidth })}
              options={[
                { value: 'narrow', label: 'Narrow' },
                { value: 'normal', label: 'Normal' },
                { value: 'wide', label: 'Wide' },
              ]}
            />
            <Segmented<Preferences['contrast']>
              legend="Contrast"
              value={p.contrast}
              onChange={(contrast) => set({ contrast })}
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'high', label: 'High' },
              ]}
            />
            <Segmented<Preferences['motion']>
              legend="Animations"
              value={p.motion}
              onChange={(motion) => set({ motion })}
              options={[
                { value: 'system', label: 'Like my device' },
                { value: 'reduce', label: 'Fewer' },
                { value: 'full', label: 'All' },
              ]}
            />
          </div>
        </div>
        <div className="mt-5 rounded-xl border border-slate-200 p-4 dark:border-slate-700" aria-label="Preview">
          <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">Preview</div>
          <div className="prose-lesson" style={{ maxWidth: 'var(--read-width)' }}>
            <p>
              <strong>Opportunity cost</strong> is what you give up when you make a choice. If you spend Saturday studying instead of working a shift, the opportunity cost is the money you could have earned. Every choice has one, because time and money are limited.
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Tip: on any lesson, press <span className="font-semibold">Focus reading</span> to hide everything except the lesson. Press Esc to leave.
        </p>
      </Section>

      <Section icon="clock" title="Time and dates" id="regional">
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
          Your time zone decides when a new day starts. Study streaks, daily goals, due flashcards and deadlines all use it.
        </p>
        <TimeZonePicker value={p.timeZone} onChange={(timeZone) => set({ timeZone })} />
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Choice<Preferences['dateFormat']>
            legend="Date format"
            value={p.dateFormat}
            onChange={(dateFormat) => set({ dateFormat })}
            options={(['auto', 'dmy', 'mdy', 'ymd'] as const).map((f) => ({ value: f, label: f === 'auto' ? 'Automatic' : sample({ ...p, dateFormat: f }).date, hint: DATE_HINT[f] }))}
          />
          <Choice<Preferences['timeFormat']>
            legend="Time format"
            value={p.timeFormat}
            onChange={(timeFormat) => set({ timeFormat })}
            options={(['auto', '12h', '24h'] as const).map((f) => ({ value: f, label: f === 'auto' ? 'Automatic' : sample({ ...p, timeFormat: f }).time, hint: TIME_HINT[f] }))}
          />
        </div>
        <Preview p={p} />
      </Section>

      <Section icon="bell" title="Reminders" id="notifications">
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
          Reminders appear at the top of your home page. Close one and it stays hidden until tomorrow. Email reminders are separate and set below.
        </p>
        <div className="grid gap-4">
          <Toggle label="Flashcards waiting for review" hint="When you have flashcards due today." checked={p.remindDue} onChange={(remindDue) => set({ remindDue })} />
          <Segmented<string>
            legend="Tests and assignments coming up"
            value={String(p.remindAssessmentDays)}
            onChange={(v) => set({ remindAssessmentDays: Number(v) })}
            options={[
              { value: '0', label: 'Off' },
              { value: '1', label: '1 day before' },
              { value: '3', label: '3 days before' },
              { value: '7', label: '1 week before' },
            ]}
          />
          <Toggle label="Daily goal not met yet" hint="From 5 pm, if you haven't reached today's study goal." checked={p.remindGoal} onChange={(remindGoal) => set({ remindGoal })} />
          <BrowserAlerts on={p.browserAlerts} onChange={(browserAlerts) => set({ browserAlerts })} />
        </div>
      </Section>

      <Section icon="mail" title="Email reminders" id="email">
        <EmailSettingsPanel Toggle={Toggle} />
      </Section>

      <Section icon="user" title="Account and privacy" id="more">
        <p className="text-sm leading-6 text-slate-600 dark:text-slate-400">
          Your name and picture, email and password, downloading your notes and data, signing out on every device and deleting your account are on your{' '}
          <Link to="/account" className="font-semibold text-accent-700 underline-offset-2 hover:underline dark:text-accent-300">
            Account page
          </Link>
          .
        </p>
      </Section>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {confirmReset ? (
          <>
            <span className="text-sm">Put every setting on this page back to its default?</span>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                preferences.restoreDefaults()
                setConfirmReset(false)
              }}
            >
              Yes, restore defaults
            </button>
            <button type="button" className="btn-ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className="btn-ghost" onClick={() => setConfirmReset(true)}>
            <Icon name="redo" className="h-4 w-4" /> Restore default settings
          </button>
        )}
      </div>
    </div>
  )
}

const DATE_HINT = { auto: "Follows your device's language", dmy: 'Day / month / year', mdy: 'Month / day / year', ymd: 'Year-month-day' } as const
const TIME_HINT = { auto: "Follows your device's language", '12h': '12-hour clock with am/pm', '24h': '24-hour clock' } as const

/** A fixed example moment, written with the given settings. */
function sample(p: Preferences) {
  const d = datesFor(p.timeZone ?? deviceTimeZone(), p.dateFormat, p.timeFormat)
  const example = Date.UTC(2026, 11, 31, 6, 30)
  return { date: d.date(example), time: d.time(example) }
}

function SaveStatus({ dirty }: { dirty: boolean }) {
  const { configured, session } = useAuth()
  const online = useOnline()
  const text = !configured || !session ? 'Saved on this device.' : !dirty ? 'Saved to your account, so every device you sign in on uses these settings.' : online ? 'Saving to your account…' : 'Saved on this device. It will be saved to your account when you are back online.'
  return (
    <p role="status" className="-mt-4 mb-6 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
      <Icon name={dirty && session ? 'clock' : 'check'} className="h-4 w-4" /> {text}
    </p>
  )
}

function Section({ icon, title, id, children }: { icon: IconName; title: string; id: string; children: ReactNode }) {
  return (
    <section id={id} className="card mb-5 scroll-mt-20 p-5 sm:p-6" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="mb-4 flex items-center gap-2 text-lg font-bold">
        <Icon name={icon} className="h-5 w-5 text-accent-600 dark:text-accent-400" /> {title}
      </h2>
      {children}
    </section>
  )
}

function Choice<T extends string>({ legend, value, onChange, options }: { legend: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; hint?: string }[] }) {
  const name = legend.toLowerCase().replace(/\W+/g, '-')
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold">{legend}</legend>
      <div className="grid gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 transition ${value === o.value ? 'border-accent-500 bg-accent-50 dark:border-accent-600 dark:bg-accent-900/30' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'}`}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="mt-1 accent-[rgb(var(--accent-600))]" />
            <span>
              <span className="block text-sm font-semibold">{o.label}</span>
              {o.hint && <span className="block text-xs text-slate-500 dark:text-slate-400">{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-bold">{label}</span>
        {hint && <span className="block text-xs text-slate-500 dark:text-slate-400">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent-500 ${checked ? 'bg-accent-600' : 'bg-slate-300 dark:bg-slate-600'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[1.375rem]' : 'left-0.5'}`} />
      </span>
    </label>
  )
}

function BrowserAlerts({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  const [note, setNote] = useState<string | null>(null)
  const change = async (want: boolean) => {
    setNote(null)
    if (!want) return onChange(false)
    if (!alertsSupported()) return setNote('This browser cannot show alerts. Your reminders still appear on the home page.')
    const perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
    if (perm !== 'granted') return setNote('Your browser is blocking alerts for this site. You can allow them in the browser\'s site settings, then try again.')
    onChange(true)
  }
  return (
    <div>
      <Toggle label="Also show a browser alert" hint="Once a day, when you open the hub. Only on this browser, and only if you allow it." checked={on && alertsSupported()} onChange={(v) => void change(v)} />
      {note && (
        <p role="status" className="mt-2 text-xs text-amber-700 dark:text-amber-300">
          {note}
        </p>
      )}
    </div>
  )
}

function Segmented<T extends string>({ legend, value, onChange, options }: { legend: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex-1 cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-center text-sm font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent-500 ${value === o.value ? 'bg-white text-accent-700 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}
          >
            <input type="radio" className="sr-only" name={legend} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function TimeZonePicker({ value, onChange }: { value: string | null; onChange: (tz: string | null) => void }) {
  const zones = useMemo(allTimeZones, [])
  const device = deviceTimeZone()
  const list = value && !zones.includes(value) ? [value, ...zones] : zones
  return (
    <div>
      <label htmlFor="tz" className="mb-1 block text-sm font-bold">
        Time zone
      </label>
      <select id="tz" className="input" aria-describedby="tz-hint" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Use this device's time zone ({pretty(device)})</option>
        {list.map((z) => (
          <option key={z} value={z}>
            {pretty(z)}
          </option>
        ))}
      </select>
      <p id="tz-hint" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {value ? 'Fixed time zone: useful if you study in one place but travel, so your streak does not jump.' : 'Changes automatically if you travel with this device.'}
      </p>
    </div>
  )
}

const pretty = (tz: string) => tz.replace(/_/g, ' ')

function Preview({ p }: { p: Preferences }) {
  const d = datesFor(p.timeZone ?? deviceTimeZone(), p.dateFormat, p.timeFormat)
  const now = Date.now()
  return (
    <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800/60">
      <span className="font-semibold">Right now it is </span>
      {d.date(now)}, {d.time(now)} <span className="text-slate-500 dark:text-slate-400">({pretty(d.tz)})</span>
    </p>
  )
}
