import type { Lesson, LessonSummary, Quiz, Unit, Week } from '@/content/schema/structure'

/**
 * Everything the student app needs to read published content.
 * Phase 2 ships a local implementation (src/data/local); Phase 3 adds a Supabase implementation
 * with the same interface, so pages do not change when the data source does.
 */
export interface ContentRepository {
  listUnits(): Promise<Unit[]>
  getUnitBySlug(slug: string): Promise<Unit | null>
  listWeeks(unitId: string): Promise<Week[]>
  listLessons(unitId: string): Promise<LessonSummary[]>
  getLesson(unitId: string, lessonKey: string): Promise<Lesson | null>
  listQuizzes(unitId: string): Promise<Quiz[]>
}
