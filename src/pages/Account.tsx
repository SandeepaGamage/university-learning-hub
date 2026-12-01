import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/features/auth/auth'
import { progress, useOutbox } from '@/features/progress/store'
import { syncOnce, syncStatus, useSyncStatus } from '@/features/sync/sync'
import { saveAllForOffline, useOfflineState } from '@/features/offline/offline'
import { contentRepo } from '@/data/hooks'
import { useOnline } from '@/lib/online'
import { Badge, Callout, LoadingState, PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icon'

type Mode = 'signin' | 'signup' | 'forgot' | 'newpass'

export function Account() {
  const auth = useAuth()
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    if (!auth.client) return
    const { data } = auth.client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [auth.client])

  return (
    <div className="mx-auto max-w-xl px-4 py-8 sm:px-6 lg:py-10">
      {!auth.configured ? (
        <>
          <PageHeader eyebrow="Account" title="Accounts are not switched on here" />
          <Callout variant="info">
            <p>This copy of the Learning Hub runs without accounts, so your progress is saved only in this browser. On the live site you can sign in to keep your progress on every device.</p>
          </Callout>
        </>
      ) : auth.loading ? (
        <LoadingState />
      ) : recovering && auth.session ? (
        <AuthForm initial="newpass" onDone={() => setRecovering(false)} />
      ) : auth.session ? (
        <SignedIn />
      ) : (
        <AuthForm initial="signin" />
      )}
    </div>
  )
}

function AuthForm({ initial, onDone }: { initial: Mode; onDone?: () => void }) {
  const { client } = useAuth()
  const [mode, setMode] = useState<Mode>(initial)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const redirect = `${window.location.origin}/account`

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!client) return
    setBusy(true)
    setError(null)
    setNotice(null)
    const r =
      mode === 'signin'
        ? await client.auth.signInWithPassword({ email, password })
        : mode === 'signup'
          ? await client.auth.signUp({ email, password, options: { data: { display_name: name.trim() }, emailRedirectTo: redirect } })
          : mode === 'forgot'
            ? await client.auth.resetPasswordForEmail(email, { redirectTo: redirect })
            : await client.auth.updateUser({ password })
    setBusy(false)
    if (r.error) return setError(friendly(r.error.message))
    if (mode === 'signup' && !('session' in r.data && r.data.session)) setNotice(`Check ${email} for a confirmation link, then come back and sign in.`)
    if (mode === 'forgot') setNotice(`If ${email} has an account, a link to reset your password is on its way.`)
    if (mode === 'newpass') onDone?.()
  }

  const titles: Record<Mode, [string, string]> = {
    signin: ['Sign in', 'Sign in to keep your progress, quiz scores and bookmarks on every device.'],
    signup: ['Create your account', 'Free, and your progress so far on this device comes with you.'],
    forgot: ['Reset your password', 'We will email you a link to choose a new password.'],
    newpass: ['Choose a new password', 'Use at least 8 characters.'],
  }

  return (
    <>
      <PageHeader eyebrow="Account" title={titles[mode][0]}>
        {titles[mode][1]}
      </PageHeader>
      <form onSubmit={submit} className="card space-y-4 p-5">
        {mode === 'signup' && (
          <Field label="Your name" hint="Shown only to you.">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
          </Field>
        )}
        {mode !== 'newpass' && (
          <Field label="Email">
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </Field>
        )}
        {mode !== 'forgot' && (
          <Field label={mode === 'newpass' ? 'New password' : 'Password'} hint={mode === 'signin' ? undefined : 'At least 8 characters.'}>
            <input
              className="input"
              type="password"
              required
              minLength={mode === 'signin' ? undefined : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            />
          </Field>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            {notice}
          </p>
        )}
        <button type="submit" className="btn-primary w-full justify-center" disabled={busy}>
          {busy ? 'Please wait…' : { signin: 'Sign in', signup: 'Create account', forgot: 'Send reset link', newpass: 'Save new password' }[mode]}
        </button>
        {mode !== 'newpass' && (
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            {mode === 'signin' ? (
              <>
                <button type="button" className="text-accent-700 underline dark:text-accent-300" onClick={() => setMode('signup')}>
                  New here? Create an account
                </button>
                <button type="button" className="text-slate-500 underline" onClick={() => setMode('forgot')}>
                  Forgot password?
                </button>
              </>
            ) : (
              <button type="button" className="text-accent-700 underline dark:text-accent-300" onClick={() => setMode('signin')}>
                Back to sign in
              </button>
            )}
          </div>
        )}
      </form>
    </>
  )
}

function SignedIn() {
  const { client, session, profile, refreshProfile } = useAuth()
  const sync = useSyncStatus()
  const outbox = useOutbox()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [saved, setSaved] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [warn, setWarn] = useState(false)
  useEffect(() => setName(profile?.display_name ?? ''), [profile?.display_name])
  if (!client || !session) return null

  const saveName = async (e: FormEvent) => {
    e.preventDefault()
    await client.from('profiles').update({ display_name: name.trim() }).eq('id', session.user.id)
    await refreshProfile()
    setSaved(true)
  }
  const signOut = async (force = false) => {
    setLeaving(true)
    await syncOnce((fn, args) => client.rpc(fn, args))
    const failed = syncStatus.get().state !== 'idle'
    if (failed && !force) {
      setLeaving(false)
      return setWarn(true)
    }
    await client.auth.signOut()
    progress.clearDevice()
  }

  const stateText = {
    idle: sync.lastSynced ? `Saved to your account at ${new Date(sync.lastSynced).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Connected to your account',
    syncing: 'Saving…',
    offline: 'Offline. Your changes are saved on this device and will be sent when you reconnect.',
    error: `Could not save: ${sync.error}`,
  }[sync.state]

  return (
    <>
      <PageHeader eyebrow="Account" title={profile?.display_name || 'Your account'}>
        Signed in as {session.user.email}
      </PageHeader>
      <section className="card mb-4 p-5" aria-label="Sync">
        <div className="flex items-center gap-2 font-bold">
          <Icon name={sync.state === 'offline' ? 'offline' : 'check'} className={`h-5 w-5 ${sync.state === 'error' ? 'text-rose-600' : sync.state === 'offline' ? 'text-amber-600' : 'text-emerald-600'}`} />
          Progress sync
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
          {stateText}
        </p>
        {outbox.length > 0 && (
          <p className="mt-1 text-xs text-slate-500">
            {outbox.length} change{outbox.length === 1 ? '' : 's'} waiting. Changes to lessons that are not in your account yet are kept until they are published.
          </p>
        )}
        <button type="button" className="btn-soft mt-3" onClick={() => syncOnce((fn, args) => client.rpc(fn, args))} disabled={sync.state === 'syncing'}>
          <Icon name="redo" className="h-4 w-4" /> Sync now
        </button>
      </section>

      <OfflineCard />

      <form onSubmit={saveName} className="card mb-4 space-y-3 p-5">
        <Field label="Your name">
          <input className="input" value={name} maxLength={80} onChange={(e) => (setName(e.target.value), setSaved(false))} />
        </Field>
        <div className="flex items-center gap-3">
          <button type="submit" className="btn-soft">
            Save name
          </button>
          {saved && <span className="text-sm text-emerald-700">Saved</span>}
          {profile?.role === 'admin' && <Badge tone="accent">Admin</Badge>}
        </div>
      </form>

      <section className="card p-5">
        <p className="text-sm text-slate-600 dark:text-slate-400">Signing out removes your progress from this device. It stays safe in your account.</p>
        {warn && (
          <Callout variant="warn" title="Some changes are not in your account yet">
            <p>If you sign out now, they will be lost. Connect to the internet and try again, or sign out anyway.</p>
          </Callout>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" onClick={() => signOut(false)} disabled={leaving}>
            {leaving ? 'Signing out…' : 'Sign out'}
          </button>
          {warn && (
            <button type="button" className="btn-ghost text-rose-700" onClick={() => signOut(true)}>
              Sign out anyway
            </button>
          )}
          <Link to="/" className="btn-primary ml-auto">
            Back to my units
          </Link>
        </div>
      </section>
    </>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

function friendly(msg: string) {
  if (/invalid login/i.test(msg)) return 'That email and password do not match. Check them and try again.'
  if (/not confirmed/i.test(msg)) return 'Please confirm your email first. Look for the link we sent you.'
  if (/already registered/i.test(msg)) return 'An account with this email already exists. Try signing in instead.'
  if (/rate limit/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.'
  return msg
}

function OfflineCard() {
  const o = useOfflineState()
  const online = useOnline()
  const when = o.savedAt ? new Date(o.savedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : null
  return (
    <section className="card mb-4 p-5" aria-label="Offline use">
      <div className="flex items-center gap-2 font-bold">
        <Icon name="offline" className="h-5 w-5 text-accent-600 dark:text-accent-400" />
        Offline use
      </div>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
        {o.busy
          ? `Saving units for offline use… ${o.done} of ${o.total || '…'}`
          : o.error
            ? `Could not save everything: ${o.error}. Try again when you are online.`
            : when
              ? `All units are saved on this device for offline use (last saved ${when}). This refreshes by itself once a day.`
              : 'Save every unit on this device so lessons, flashcards and quizzes work without internet.'}
      </p>
      <button type="button" className="btn-soft mt-3" onClick={() => void saveAllForOffline(contentRepo)} disabled={o.busy || !online}>
        <Icon name="redo" className="h-4 w-4" /> {when ? 'Save again now' : 'Make all units available offline'}
      </button>
      {!online && <p className="mt-2 text-xs text-slate-500">You are offline. Connect to the internet to save the latest content.</p>}
    </section>
  )
}
