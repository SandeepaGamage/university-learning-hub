import { useEffect, useRef } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Callout, LoadingState } from '@/components/ui'
import { Account } from '@/pages/Account'
import { useAuth } from './auth'

/**
 * Wherever accounts are switched on, every page needs a signed-in account (only the account page
 * itself is open). Signing in on this screen opens the page that was asked for.
 */
export function RequireSignIn() {
  const { configured, loading, session } = useAuth()
  const userId = session?.user.id ?? null
  const queries = useQueryClient()
  const seen = useRef(userId)

  // Content is read with the signed-in account's rights, so start fresh whenever the account changes.
  useEffect(() => {
    if (seen.current === userId) return
    seen.current = userId
    queries.resetQueries()
  }, [userId, queries])

  if (!configured) return <Outlet />
  if (loading) return <LoadingState label="Checking your account" />
  if (session) return <Outlet />
  return (
    <div>
      <div className="mx-auto max-w-md px-4 pt-8 sm:px-6">
        <Callout variant="info" title="Sign in to start learning">
          Lessons, quizzes and your progress are available to signed-in students. Sign in, or create a free account, and the page you asked for will open.
        </Callout>
        <p className="mt-3 text-center text-sm">
          <Link to="/install" className="font-semibold text-accent-700 underline dark:text-accent-300">
            Download the Learning Hub to your device
          </Link>
        </p>
      </div>
      <Account />
    </div>
  )
}
