import type { Unit, Week } from './schema/structure'

type Named = Pick<Week, 'number' | 'label'>

/** What to call one part of a unit: "Topic 3", "Week 3", or its own label such as "Assessment 2". */
export const periodName = (unit: Pick<Unit, 'periodLabel'>, week: Named) => week.label ?? `${unit.periodLabel} ${week.number}`

/** The same, when only the week's number is known (questions, flashcards, search results). */
export const periodNameOf = (unit: Pick<Unit, 'periodLabel'>, weeks: Named[] | undefined, number: number) =>
  periodName(unit, weeks?.find((w) => w.number === number) ?? { number })

/** The short mark on a unit's path and menu: "3", or "A2" for "Assessment 2". */
export const periodMark = (week: Named) => week.label?.replace(/[^A-Z0-9]/g, '').slice(0, 3) || String(week.number)
