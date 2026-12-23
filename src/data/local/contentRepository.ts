import type { Lesson, LessonSummary, Quiz, Unit, Week } from '@/content/schema/structure'
import type { QuestionFile, UnitFile, WeekFile } from '@/content/schema/files'
import type { ContentRepository, UnitQuestion, WeekMaterials } from '../repository'

/**
 * Reads the content files in content/<unit>/ that ship with the site. Unit summaries are bundled;
 * each week's lessons and questions are separate files that download only when needed.
 * Used for the preview build and offline fallback; the live site reads Supabase.
 */
const unitFiles = import.meta.glob<UnitFile>('/content/*/unit.json', { eager: true, import: 'default' })
const weekFiles = import.meta.glob<WeekFile>('/content/*/weeks/*.json', { import: 'default' })
const questionFiles = import.meta.glob<QuestionFile>('/content/*/questions/*.json', { import: 'default' })

const unitFileList = Object.values(unitFiles)

const toUnit = ({ quizzes: _q, ...u }: UnitFile): Unit => u
const filesFor = <T,>(files: Record<string, () => Promise<T>>, unitId: string) =>
  Object.entries(files)
    .filter(([path]) => path.startsWith(`/content/${unitId}/`))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([, load]) => load)

const weekCache = new Map<string, Promise<WeekFile[]>>()
function loadWeeks(unitId: string): Promise<WeekFile[]> {
  let p = weekCache.get(unitId)
  if (!p) {
    p = Promise.all(filesFor(weekFiles, unitId).map((load) => load())).then((ws) => ws.sort((a, b) => a.number - b.number))
    weekCache.set(unitId, p)
  }
  return p
}

const toWeek = (w: WeekFile): Week => ({
  id: `${w.unitId}.w${w.number}`,
  unitId: w.unitId,
  number: w.number,
  ...(w.label ? { label: w.label } : {}),
  title: w.title,
  shortTitle: w.shortTitle,
  description: w.description,
  displayOrder: w.number,
})

function summaries(w: WeekFile): LessonSummary[] {
  return w.lessons.map((l) => ({
    id: l.key,
    key: l.key,
    weekId: `${w.unitId}.w${w.number}`,
    topicTitle: w.topicTitle,
    title: l.title,
    summary: l.summary,
    displayOrder: w.number * 1000 + l.displayOrder,
  }))
}

export const contentRepository: ContentRepository = {
  async listUnits() {
    return unitFileList.map(toUnit).sort((a, b) => a.displayOrder - b.displayOrder)
  },
  async getUnitBySlug(slug) {
    const u = unitFileList.find((x) => x.slug === slug)
    return u ? toUnit(u) : null
  },
  async listWeeks(unitId) {
    return (await loadWeeks(unitId)).map(toWeek)
  },
  async listLessons(unitId) {
    return (await loadWeeks(unitId)).flatMap(summaries)
  },
  async getLesson(unitId, lessonKey) {
    for (const w of await loadWeeks(unitId)) {
      const l = w.lessons.find((x) => x.key === lessonKey)
      if (l) return { ...summaries(w).find((s) => s.key === lessonKey)!, version: 1, objectives: [], blocks: l.blocks } satisfies Lesson
    }
    return null
  },
  async listFullLessons(unitId) {
    return (await loadWeeks(unitId)).flatMap((w) => {
      const sums = summaries(w)
      return w.lessons.map((l, i): Lesson => ({ ...sums[i], version: 1, objectives: [], blocks: l.blocks }))
    })
  },
  async listQuizzes(unitId) {
    const u = unitFileList.find((x) => x.id === unitId)
    return (u?.quizzes ?? []).map((q): Quiz => ({ ...q, unitId }))
  },
  async listWeekMaterials(unitId) {
    return (await loadWeeks(unitId)).map(({ lessons: _l, ...w }): WeekMaterials => w)
  },
  async listQuestions(unitId) {
    const files = await Promise.all(filesFor(questionFiles, unitId).map((load) => load()))
    return files.flatMap((f) => f.questions.map((q): UnitQuestion => ({ ...q, week: f.week })))
  },
}

/** All of a unit's content files exactly as bundled with the site (used by the admin screen to stage releases). */
export async function bundledUnitFiles(unitId: string): Promise<{ unit: UnitFile; weeks: WeekFile[]; questions: QuestionFile[] } | null> {
  const unit = unitFileList.find((u) => u.id === unitId)
  if (!unit) return null
  const [weeks, questions] = await Promise.all([loadWeeks(unitId), Promise.all(filesFor(questionFiles, unitId).map((load) => load()))])
  return { unit, weeks, questions: questions.sort((a, b) => a.week - b.week) }
}
export const bundledUnitIds = () => unitFileList.map((u) => u.id)
