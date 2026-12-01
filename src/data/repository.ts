import type { Lesson, LessonSummary, Quiz, Unit, Week } from '@/content/schema/structure'
import type { WeekFile } from '@/content/schema/files'
import type { Question } from '@/content/schema/questions'

/** Everything about a week except its lessons: intro, objectives, key terms, cards, formulas and more. */
export type WeekMaterials = Omit<WeekFile, 'lessons'>

/** A question with the week it belongs to. */
export type UnitQuestion = Question & { week: number }

/**
 * Everything the student app needs to read published content. The local implementation reads the
 * content files bundled with the site; the Supabase implementation reads the published database
 * rows. Pages do not change when the data source does.
 */
export interface ContentRepository {
  listUnits(): Promise<Unit[]>
  getUnitBySlug(slug: string): Promise<Unit | null>
  listWeeks(unitId: string): Promise<Week[]>
  listLessons(unitId: string): Promise<LessonSummary[]>
  getLesson(unitId: string, lessonKey: string): Promise<Lesson | null>
  /** Every lesson with its blocks (for search). */
  listFullLessons(unitId: string): Promise<Lesson[]>
  listQuizzes(unitId: string): Promise<Quiz[]>
  listWeekMaterials(unitId: string): Promise<WeekMaterials[]>
  listQuestions(unitId: string): Promise<UnitQuestion[]>
}
