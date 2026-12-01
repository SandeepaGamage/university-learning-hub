import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { contentRepo, useUnits } from '@/data/hooks'
import { useProgress } from '@/features/progress/store'
import { builtInCards, personalCards, type StudyCard } from './deck'

/** Every card the student can review: built-in cards from all units, then their own. */
export function useStudyCards(): { cards: StudyCard[]; loading: boolean; error: boolean } {
  const units = useUnits()
  const list = units.data ?? []
  const mats = useQueries({ queries: list.map((u) => ({ queryKey: ['weekMaterials', u.id], queryFn: () => contentRepo.listWeekMaterials(u.id) })) })
  const state = useProgress()
  const ready = mats.map((m) => m.data)
  const cards = useMemo(
    () => [...list.flatMap((u, i) => (ready[i] ? builtInCards(u.id, ready[i]!) : [])), ...personalCards(state)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list, ...ready, state.pcards, state.decks],
  )
  return { cards, loading: units.isLoading || mats.some((m) => m.isLoading), error: units.isError || mats.some((m) => m.isError) }
}
