import { useQuery } from '@tanstack/react-query'
import { contentRepository } from './local/contentRepository'
import type { ContentRepository } from './repository'
import { createSupabaseRepository } from './supabase/supabaseRepository'
import { supabase } from '@/lib/supabase'

// Content comes from Supabase once sign-in exists (Phase 6) and VITE_CONTENT_SOURCE=supabase is set.
// Until then the site reads the content files bundled with it.
export const contentFromDatabase = import.meta.env.VITE_CONTENT_SOURCE === 'supabase' && !!supabase
export const contentRepo: ContentRepository = contentFromDatabase && supabase ? createSupabaseRepository(supabase) : contentRepository

export const useUnits = () => useQuery({ queryKey: ['units'], queryFn: () => contentRepo.listUnits() })
export const useUnit = (slug: string | undefined) => useQuery({ queryKey: ['unit', slug], queryFn: () => contentRepo.getUnitBySlug(slug!), enabled: !!slug })
export const useWeeks = (unitId: string | undefined) => useQuery({ queryKey: ['weeks', unitId], queryFn: () => contentRepo.listWeeks(unitId!), enabled: !!unitId })
export const useLessons = (unitId: string | undefined) => useQuery({ queryKey: ['lessons', unitId], queryFn: () => contentRepo.listLessons(unitId!), enabled: !!unitId })
export const useLesson = (unitId: string | undefined, key: string | undefined) =>
  useQuery({ queryKey: ['lesson', unitId, key], queryFn: () => contentRepo.getLesson(unitId!, key!), enabled: !!unitId && !!key })
export const useQuizzes = (unitId: string | undefined) => useQuery({ queryKey: ['quizzes', unitId], queryFn: () => contentRepo.listQuizzes(unitId!), enabled: !!unitId })
export const useWeekMaterials = (unitId: string | undefined) =>
  useQuery({ queryKey: ['weekMaterials', unitId], queryFn: () => contentRepo.listWeekMaterials(unitId!), enabled: !!unitId })
export const useQuestions = (unitId: string | undefined) => useQuery({ queryKey: ['questions', unitId], queryFn: () => contentRepo.listQuestions(unitId!), enabled: !!unitId })
export const useFullLessons = (unitId: string | undefined) => useQuery({ queryKey: ['fullLessons', unitId], queryFn: () => contentRepo.listFullLessons(unitId!), enabled: !!unitId })
