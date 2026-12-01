import type { QuestionFile, UnitFile, WeekFile } from './schema/files'

/** One entry of a draft release, in the shape the database function add_release_items expects. */
export interface ReleaseItem {
  kind: 'unit' | 'week' | 'lesson' | 'question' | 'quiz'
  key: string
  unitId: string
  weekNumber?: number
  action?: 'add' | 'update' | 'remove'
  changeSize?: 'minor' | 'major'
  body?: Record<string, unknown>
}

/**
 * Turns one unit's content files into release items: the unit, its quizzes, each week's
 * materials, each lesson and each question become separate items with permanent keys.
 */
export function releaseItemsForUnit(unit: UnitFile, weeks: WeekFile[], questionFiles: QuestionFile[]): ReleaseItem[] {
  const { quizzes, ...unitBody } = unit
  const items: ReleaseItem[] = [{ kind: 'unit', key: unit.id, unitId: unit.id, body: unitBody }]
  for (const q of quizzes) {
    const { id, ...body } = q
    items.push({ kind: 'quiz', key: id, unitId: unit.id, body })
  }
  for (const w of weeks) {
    const { lessons, ...weekBody } = w
    items.push({ kind: 'week', key: `${unit.id}.w${w.number}`, unitId: unit.id, weekNumber: w.number, body: weekBody })
    for (const l of lessons) {
      const { key, ...body } = l
      items.push({ kind: 'lesson', key, unitId: unit.id, weekNumber: w.number, body })
    }
  }
  for (const f of questionFiles)
    for (const q of f.questions) {
      const { key, ...body } = q
      items.push({ kind: 'question', key, unitId: unit.id, weekNumber: f.week, body })
    }
  return items
}
