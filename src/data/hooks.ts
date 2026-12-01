import { useQuery } from '@tanstack/react-query'
import { localRepository } from './local/localRepository'
import type { ContentRepository } from './repository'

const repo: ContentRepository = localRepository

export const useUnits = () => useQuery({ queryKey: ['units'], queryFn: () => repo.listUnits() })
export const useUnit = (slug: string | undefined) => useQuery({ queryKey: ['unit', slug], queryFn: () => repo.getUnitBySlug(slug!), enabled: !!slug })
export const useWeeks = (unitId: string | undefined) => useQuery({ queryKey: ['weeks', unitId], queryFn: () => repo.listWeeks(unitId!), enabled: !!unitId })
export const useLessons = (unitId: string | undefined) => useQuery({ queryKey: ['lessons', unitId], queryFn: () => repo.listLessons(unitId!), enabled: !!unitId })
export const useLesson = (unitId: string | undefined, key: string | undefined) =>
  useQuery({ queryKey: ['lesson', unitId, key], queryFn: () => repo.getLesson(unitId!, key!), enabled: !!unitId && !!key })
export const useQuizzes = (unitId: string | undefined) => useQuery({ queryKey: ['quizzes', unitId], queryFn: () => repo.listQuizzes(unitId!), enabled: !!unitId })
