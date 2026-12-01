import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Callout } from '@/components/ui'
import { Icon, type IconName } from '@/components/Icon'
import { useAuth } from '@/features/auth/auth'
import { progress, useProgress } from '@/features/progress/store'
import { syncOnce, syncStatus } from '@/features/sync/sync'
import { useUnits } from '@/data/hooks'
import { useOnline } from '@/lib/online'
import { Avatar } from './Avatar'
import { accountApi, checkAvatar, notesMarkdown, saveFile, squareAvatar } from './account'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

export function Card({ icon, title, children, label, tone = 'default' }: { icon: IconName; title: string; children: ReactNode; label?: string; tone?: 'default' | 'danger' }) {
  return (
    <section className={`card mb-4 p-5 ${tone === 'danger' ? 'border-rose-200 dark:border-rose-900/60' : ''}`} aria-label={label ?? title}>
      <h2 className={`mb-3 flex items-center gap-2 font-bold ${tone === 'danger' ? 'text-rose-700 dark:text-rose-300' : ''}`}>
        <Icon name={icon} className={`h-5 w-5 ${tone === 'danger' ? '' : 'text-accent-600 dark:text-accent-400'}`} /> {title}
      </h2>
      {children}
    </section>
  )
}

function Message({ error, notice }: { error: string | null; notice: string | null }) {
  return (
    <>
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
    </>
  )
}

export function friendly(msg: string) {
  if (/invalid login/i.test(msg)) return 'That email and password do not match. Check them and try again.'
  if (/not confirmed/i.test(msg)) return 'Please confirm your email first. Look for the link we sent you.'
  if (/already registered|already been registered/i.test(msg)) return 'An account with this email already exists.'
  if (/rate limit|security purposes/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.'
  if (/should be different/i.test(msg)) return 'The new password must be different from the old one.'
  if (/failed to fetch|network/i.test(msg)) return 'Could not reach your account. Check your internet connection and try again.'
  return msg
}

/** Name and profile picture. */
export function ProfileCard() {
  const { client, session, profile, refreshProfile } = useAuth()
  const qc = useQueryClient()
  const online = useOnline()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [savedName, setSavedName] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const [lastName, setLastName] = useState(profile?.display_name)
  if (profile?.display_name !== lastName) {
    setLastName(profile?.display_name)
    setName(profile?.display_name ?? '')
  }
  if (!client || !session) return null
  const api = accountApi(client, session.user.id)

  const saveName = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const { error } = await client.from('profiles').update({ display_name: name.trim() }).eq('id', session.user.id)
    if (error) return setError(friendly(error.message))
    await refreshProfile()
    setSavedName(true)
  }
  const pick = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    const why = checkAvatar(file)
    if (why) return setError(why)
    setBusy(true)
    try {
      await api.setAvatar(await squareAvatar(file), profile?.avatar_path)
      await refreshProfile()
      await qc.invalidateQueries({ queryKey: ['avatar'] })
    } catch (e) {
      setError(friendly((e as Error).message))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  const removePicture = async () => {
    if (!profile?.avatar_path) return
    setBusy(true)
    setError(null)
    try {
      await api.removeAvatar(profile.avatar_path)
      await refreshProfile()
    } catch (e) {
      setError(friendly((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card icon="user" title="Profile">
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Avatar size="lg" />
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Choose a profile picture" onChange={(e) => void pick(e.target.files?.[0])} />
          <button type="button" className="btn-soft" onClick={() => input.current?.click()} disabled={busy || !online}>
            {busy ? 'Saving…' : profile?.avatar_path ? 'Change picture' : 'Add a picture'}
          </button>
          {profile?.avatar_path && (
            <button type="button" className="btn-ghost" onClick={() => void removePicture()} disabled={busy || !online}>
              Remove picture
            </button>
          )}
        </div>
        <p className="w-full text-xs text-slate-500">Only you can see your picture. It is cropped to a square and made small before it is saved.</p>
      </div>
      <form onSubmit={saveName} className="space-y-3">
        <Field label="Your name">
          <input className="input" value={name} maxLength={80} onChange={(e) => (setName(e.target.value), setSavedName(false))} />
        </Field>
        <div className="flex items-center gap-3">
          <button type="submit" className="btn-soft" disabled={!online}>
            Save name
          </button>
          {savedName && <span className="text-sm text-emerald-700 dark:text-emerald-400">Saved</span>}
        </div>
      </form>
      {error && (
        <div className="mt-3">
          <Message error={error} notice={null} />
        </div>
      )}
    </Card>
  )
}

/** Change the sign-in email or the password. */
export function EmailPasswordCard() {
  const { client, session } = useAuth()
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState<'email' | 'password' | null>(null)
  const [emailMsg, setEmailMsg] = useState<[string | null, string | null]>([null, null])
  const [passMsg, setPassMsg] = useState<[string | null, string | null]>([null, null])
  if (!client || !session) return null
  const me = session.user.email ?? ''
  const pending = (session.user as { new_email?: string }).new_email

  const changeEmail = async (e: FormEvent) => {
    e.preventDefault()
    const to = email.trim()
    if (to.toLowerCase() === me.toLowerCase()) return setEmailMsg(['That is already your email.', null])
    setBusy('email')
    setEmailMsg([null, null])
    const { error } = await client.auth.updateUser({ email: to }, { emailRedirectTo: `${window.location.origin}/account` })
    setBusy(null)
    if (error) return setEmailMsg([friendly(error.message), null])
    setEmail('')
    setEmailMsg([null, `Almost done. Open the confirmation link we sent to ${to}${me ? ` (and the one sent to ${me}, if you get one)` : ''}. Your email changes once it is confirmed.`])
  }
  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (next !== again) return setPassMsg(['The two new passwords are not the same.', null])
    setBusy('password')
    setPassMsg([null, null])
    // Check the current password first, so someone using an unlocked device cannot change it.
    const check = await client.auth.signInWithPassword({ email: me, password: current })
    if (check.error) {
      setBusy(null)
      return setPassMsg([/invalid login/i.test(check.error.message) ? 'Your current password is not right.' : friendly(check.error.message), null])
    }
    const { error } = await client.auth.updateUser({ password: next })
    setBusy(null)
    if (error) return setPassMsg([friendly(error.message), null])
    setCurrent('')
    setNext('')
    setAgain('')
    setPassMsg([null, 'Your password has been changed.'])
  }

  return (
    <Card icon="lock" title="Email and password">
      <form onSubmit={changeEmail} className="space-y-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          You sign in with <strong>{me}</strong>.{pending ? ` Waiting for you to confirm ${pending}.` : ''}
        </p>
        <Field label="New email">
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </Field>
        <Message error={emailMsg[0]} notice={emailMsg[1]} />
        <button type="submit" className="btn-soft" disabled={busy !== null}>
          {busy === 'email' ? 'Please wait…' : 'Change email'}
        </button>
      </form>
      <hr className="my-5 border-slate-200 dark:border-slate-700" />
      <form onSubmit={changePassword} className="space-y-3">
        <input type="email" value={me} autoComplete="username" readOnly hidden />
        <Field label="Current password">
          <input className="input" type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </Field>
        <Field label="New password" hint="At least 8 characters.">
          <input className="input" type="password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="New password again">
          <input className="input" type="password" required minLength={8} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
        </Field>
        <Message error={passMsg[0]} notice={passMsg[1]} />
        <button type="submit" className="btn-soft" disabled={busy !== null}>
          {busy === 'password' ? 'Please wait…' : 'Change password'}
        </button>
      </form>
    </Card>
  )
}

/** What is stored, and copies of it to keep. */
export function DataCard() {
  const { client, session } = useAuth()
  const state = useProgress()
  const units = useUnits()
  const online = useOnline()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!client || !session) return null
  const day = new Date().toISOString().slice(0, 10)
  const unitName = (id: string | null) => {
    const u = id ? units.data?.find((x) => x.id === id) : undefined
    return u ? `${u.code} ${u.name}` : id ? id.toUpperCase() : 'Not linked to a unit'
  }
  const notes = Object.keys(state.notes).length

  const exportAll = async () => {
    setBusy(true)
    setError(null)
    try {
      await syncOnce((fn, args) => client.rpc(fn, args))
      const data = await accountApi(client, session.user.id).exportAll()
      saveFile(`learning-hub-data-${day}.json`, JSON.stringify({ email: session.user.email, ...(data as object) }, null, 2), 'application/json')
    } catch (e) {
      setError(friendly((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card icon="shield" title="Your data and privacy">
      <p className="text-sm text-slate-600 dark:text-slate-400">Your account keeps:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-400">
        <li>your name, email, picture and settings;</li>
        <li>your study progress: lessons, quiz answers, flashcards, focus sessions, goals and plans;</li>
        <li>your notes, highlights, saved links, collections and uploaded files.</li>
      </ul>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Only you can see them. Admins manage lesson content but cannot see your notes or files. Nothing is shared, sold or used for advertising.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-soft" onClick={() => saveFile(`my-notes-${day}.md`, notesMarkdown(state.notes, unitName), 'text/markdown')}>
          <Icon name="download" className="h-4 w-4" /> Download my notes ({notes})
        </button>
        <button type="button" className="btn-soft" onClick={() => void exportAll()} disabled={busy || !online}>
          <Icon name="download" className="h-4 w-4" /> {busy ? 'Preparing…' : 'Download all my data'}
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">Notes download as a Markdown text file you can open in any notes app. All your data downloads as a JSON file. Uploaded files are downloaded one by one from My Resources.</p>
      {error && (
        <div className="mt-3">
          <Message error={error} notice={null} />
        </div>
      )}
    </Card>
  )
}

/** Sign out on this device, or on every device. */
export function SignOutCard() {
  const { client } = useAuth()
  const [leaving, setLeaving] = useState<'local' | 'global' | null>(null)
  const [warn, setWarn] = useState<'local' | 'global' | null>(null)
  if (!client) return null

  const signOut = async (scope: 'local' | 'global', force = false) => {
    setLeaving(scope)
    await syncOnce((fn, args) => client.rpc(fn, args))
    if (syncStatus.get().state !== 'idle' && !force) {
      setLeaving(null)
      return setWarn(scope)
    }
    await client.auth.signOut({ scope })
    progress.clearDevice()
  }

  return (
    <Card icon="logout" title="Sign out">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Signing out removes your progress from this device. It stays safe in your account. Use <strong>Sign out everywhere</strong> if you signed in on a shared or lost device.
      </p>
      {warn && (
        <div className="mt-3">
          <Callout variant="warn" title="Some changes are not in your account yet">
            <p>If you sign out now, they will be lost. Connect to the internet and try again, or sign out anyway.</p>
          </Callout>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" onClick={() => void signOut('local')} disabled={leaving !== null}>
          {leaving === 'local' ? 'Signing out…' : 'Sign out'}
        </button>
        <button type="button" className="btn-ghost" onClick={() => void signOut('global')} disabled={leaving !== null}>
          {leaving === 'global' ? 'Signing out…' : 'Sign out everywhere'}
        </button>
        {warn && (
          <button type="button" className="btn-ghost text-rose-700" onClick={() => void signOut(warn, true)}>
            Sign out anyway
          </button>
        )}
      </div>
    </Card>
  )
}

export const DELETE_WORD = 'DELETE'

/** Delete the account and everything in it, after typing a word to confirm. */
export function DeleteAccountCard() {
  const { client, session, profile } = useAuth()
  const online = useOnline()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!client || !session) return null

  if (profile?.role === 'admin')
    return (
      <Card icon="trash" title="Delete account" tone="danger">
        <p className="text-sm text-slate-600 dark:text-slate-400">Admin accounts cannot be deleted from here, so the site always has someone who can publish content.</p>
      </Card>
    )

  const remove = async () => {
    setBusy(true)
    setError(null)
    try {
      await accountApi(client, session.user.id).deleteAccount()
      await client.auth.signOut({ scope: 'local' }).catch(() => null)
      progress.clearDevice()
      navigate('/account?deleted=1', { replace: true })
    } catch (e) {
      setError(friendly((e as Error).message))
      setBusy(false)
    }
  }

  return (
    <Card icon="trash" title="Delete account" tone="danger">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        This permanently deletes your account, your progress, notes, flashcards, plans, saved links and uploaded files. <strong>It cannot be undone.</strong> Download your data first if you want a copy.
      </p>
      {!open ? (
        <button type="button" className="btn-ghost mt-3 text-rose-700 dark:text-rose-300" onClick={() => setOpen(true)}>
          Delete my account…
        </button>
      ) : (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (word === DELETE_WORD) void remove()
          }}
        >
          <Field label={`Type ${DELETE_WORD} to confirm`}>
            <input className="input" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" spellCheck={false} />
          </Field>
          <Message error={error} notice={null} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary !bg-rose-600 hover:!bg-rose-700" disabled={word !== DELETE_WORD || busy || !online}>
              {busy ? 'Deleting…' : 'Delete my account forever'}
            </button>
            <button type="button" className="btn-ghost" onClick={() => (setOpen(false), setWord(''), setError(null))} disabled={busy}>
              Cancel
            </button>
          </div>
          {!online && <p className="text-xs text-slate-500">You are offline. Connect to the internet to delete your account.</p>}
        </form>
      )}
    </Card>
  )
}
