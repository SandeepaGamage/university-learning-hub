import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { emailApi } from '@/features/email/email'

/**
 * Opened from "Turn off all reminder emails" in an email. Works without signing in. It waits for a
 * click, so email security scanners that open links do not switch emails off by accident.
 */
export function Unsubscribe() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const { client } = useAuth()
  const api = useMemo(() => (client ? emailApi(client) : null), [client])
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'unknown' | 'error'>('idle')
  const valid = /^[0-9a-f-]{36}$/i.test(token)

  const go = async () => {
    if (!api) return setState('error')
    setState('working')
    try {
      setState((await api.unsubscribe(token)) ? 'done' : 'unknown')
    } catch {
      setState('error')
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader eyebrow="Email reminders" title="Turn off reminder emails">
        You will stop getting reminder emails from the Learning Hub. Your reminders inside the hub are not affected.
      </PageHeader>
      <div className="card p-5" role="status">
        {!valid ? (
          <p>This link is not complete. Open it again from the email, or turn emails off in your settings.</p>
        ) : state === 'done' ? (
          <p>Done. You won't get any more reminder emails. You can turn them back on any time in Settings.</p>
        ) : state === 'unknown' ? (
          <p>We couldn't find the settings for this link. It may be from an account that no longer exists.</p>
        ) : (
          <>
            {state === 'error' && <p className="mb-3 text-red-700 dark:text-red-300">That didn't work. Check your connection and try again.</p>}
            <button type="button" className="btn-primary" disabled={state === 'working'} onClick={() => void go()}>
              {state === 'working' ? 'Turning off…' : 'Turn off reminder emails'}
            </button>
          </>
        )}
        <p className="mt-4 text-sm">
          <Link to="/settings#email" className="font-semibold text-accent-700 underline-offset-2 hover:underline dark:text-accent-300">
            Email settings
          </Link>{' '}
          (sign-in needed)
        </p>
      </div>
    </div>
  )
}
