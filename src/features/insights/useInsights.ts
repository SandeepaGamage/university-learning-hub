import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/auth'
import { progress, useOutbox, useProgress, type Goal } from '@/features/progress/store'
import { useDates } from '@/features/preferences/preferences'
import { useSyncStatus } from '@/features/sync/sync'
import { localActivity, mergeActivity, type Activity } from './activity'
import { statsFromAnswers, type QuestionStats } from './weakTopics'

const isMissing = (e: { message: string; code?: string }) => e.code === 'PGRST202' || e.code === '42883' || /Could not find the function/i.test(e.message)

/**
 * Study activity per day from `from` to `to` (day keys). Signed in, it comes from the account
 * (every device), topped up with this device's changes not sent yet. Signed out, or before the
 * account answers, it comes from this device alone.
 */
export function useActivity(from: string, to: string): { activity: Activity; fromAccount: boolean } {
  const { client, session } = useAuth()
  const state = useProgress()
  const { tz } = useDates()
  const { lastSynced } = useSyncStatus()
  const uid = session?.user.id
  const q = useQuery({
    queryKey: ['activity', uid, from, to, tz, lastSynced],
    enabled: !!client && !!uid,
    placeholderData: (prev) => prev,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await client!.rpc('my_activity', {
        p_from: from,
        p_to: to,
        p_tz: tz,
      })
      if (error) {
        if (isMissing(error)) return null
        throw error
      }
      return data as { days: Activity; goals: Goal[] }
    },
  })
  const server = q.data
  useEffect(() => {
    if (server) progress.mergeGoals(server.goals)
  }, [server])
  const activity = useMemo(() => {
    const local = localActivity(state, tz)
    return server ? mergeActivity(server.days, local) : local
  }, [server, state, tz])
  return { activity, fromAccount: !!server }
}

/** Answers per question since `since` (ms). Signed in: every answer ever given; signed out: the last answer on this device. */
export function useQuestionStats(since: number): {
  stats: QuestionStats
  fromAccount: boolean
  loading: boolean
} {
  const { client, session } = useAuth()
  const state = useProgress()
  const outbox = useOutbox()
  const { lastSynced } = useSyncStatus()
  const uid = session?.user.id
  const q = useQuery({
    queryKey: ['questionStats', uid, since, lastSynced],
    enabled: !!client && !!uid,
    placeholderData: (prev) => prev,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await client!.rpc('my_question_stats', {
        p_from: new Date(since).toISOString(),
        p_to: new Date(Date.now() + 86_400_000).toISOString(),
      })
      if (error) {
        if (isMissing(error)) return null
        throw error
      }
      return data as QuestionStats
    },
  })
  const stats = useMemo(() => {
    const local = statsFromAnswers(state.answers, since)
    if (!q.data) return local
    // Answers not sent yet are added on top of the account's.
    const out = { ...q.data }
    for (const o of outbox) {
      if (o.type !== 'answer' || Date.parse(o.at) < since) continue
      const s = out[o.key] ?? [0, 0, false]
      out[o.key] = [s[0] + 1, s[1] + (o.correct ? 1 : 0), o.correct]
    }
    return out
  }, [q.data, state.answers, outbox, since])
  return { stats, fromAccount: !!q.data, loading: q.isLoading }
}
