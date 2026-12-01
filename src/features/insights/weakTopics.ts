/**
 * Weak-topic charts: how often the student got questions right, grouped by topic (week), type of
 * question or quiz. Groups with too few answers are shown but never called weak, because a couple
 * of answers say little.
 */

/** Per question key: [times answered, times right, whether the last answer was right]. */
export type QuestionStats = Record<string, [number, number, boolean]>

export interface QuestionMeta {
  key: string
  unit: string
  week: number
  kind: string
}
export interface GroupDef {
  id: string
  label: string
  /** Where "Revise" goes; practice of the wrong answers is built from the keys. */
  revise: string | null
  keys: string[]
}
export interface GroupRow {
  id: string
  label: string
  revise: string | null
  answers: number
  right: number
  /** Share right, 0-100, or null when nothing was answered. */
  accuracy: number | null
  questionsTried: number
  questionsTotal: number
  /** Questions whose last answer was wrong. */
  wrongKeys: string[]
  weak: boolean
}

/** At least this many answers before a group can be called weak. */
export const MIN_ANSWERS = 3
/** Below this share right, a group is weak. */
export const WEAK_BELOW = 60

export const KIND_LABEL: Record<string, string> = {
  concept: 'Understanding ideas',
  application: 'Applying ideas',
  scenario: 'Scenarios',
  calculation: 'Calculations',
}

export function groupRows(groups: GroupDef[], stats: QuestionStats): GroupRow[] {
  const rows = groups.map((g): GroupRow => {
    let answers = 0
    let right = 0
    let tried = 0
    const wrongKeys: string[] = []
    for (const k of g.keys) {
      const s = stats[k]
      if (!s) continue
      answers += s[0]
      right += s[1]
      tried++
      if (!s[2]) wrongKeys.push(k)
    }
    const accuracy = answers ? Math.round((100 * right) / answers) : null
    return {
      id: g.id,
      label: g.label,
      revise: g.revise,
      answers,
      right,
      accuracy,
      questionsTried: tried,
      questionsTotal: g.keys.length,
      wrongKeys,
      weak: accuracy !== null && answers >= MIN_ANSWERS && accuracy < WEAK_BELOW,
    }
  })
  // Weakest first; groups with enough answers before thin ones; untried groups last.
  const rank = (r: GroupRow) => (r.accuracy === null ? 2 : r.answers < MIN_ANSWERS ? 1 : 0)
  return rows.sort((a, b) => rank(a) - rank(b) || (a.accuracy ?? 0) - (b.accuracy ?? 0) || b.answers - a.answers || a.label.localeCompare(b.label))
}

/** Local stand-in when signed out: this device keeps only each question's last answer. */
export function statsFromAnswers(answers: Record<string, { correct: boolean; at: number }>, since: number): QuestionStats {
  const out: QuestionStats = {}
  for (const [k, a] of Object.entries(answers)) if (a.at >= since) out[k] = [1, a.correct ? 1 : 0, a.correct]
  return out
}
