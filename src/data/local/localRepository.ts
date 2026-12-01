import type { ContentRepository } from '../repository'
import { lessonSummaries, lessons, quizzes, units, weeks } from './seed'

export const localRepository: ContentRepository = {
  async listUnits() {
    return [...units].sort((a, b) => a.displayOrder - b.displayOrder)
  },
  async getUnitBySlug(slug) {
    return units.find((u) => u.slug === slug) ?? null
  },
  async listWeeks(unitId) {
    return weeks.filter((w) => w.unitId === unitId).sort((a, b) => a.displayOrder - b.displayOrder)
  },
  async listLessons(unitId) {
    return lessonSummaries.filter((l) => l.weekId.startsWith(`${unitId}.`)).sort((a, b) => a.displayOrder - b.displayOrder)
  },
  async getLesson(unitId, lessonKey) {
    return lessons.find((l) => l.key === lessonKey && l.weekId.startsWith(`${unitId}.`)) ?? null
  },
  async listQuizzes(unitId) {
    return quizzes.filter((q) => q.unitId === unitId)
  },
}
