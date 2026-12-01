import { dismiss, dismissedToday, reminders, takeUnalerted } from './reminders'

const on = { remindDue: true, remindAssessmentDays: 3, remindGoal: true }
const base = { cardsLeft: 12, assessments: [], goalMet: false, hour: 9 }

describe('reminders', () => {
  beforeEach(() => localStorage.clear())

  it('lists due flashcards, close assessments and an evening goal reminder', () => {
    const list = reminders(on, {
      ...base,
      hour: 18,
      assessments: [
        { id: 'a', title: 'Quiz 2', unitCode: 'ECO100', days: 5 },
        { id: 'b', title: 'Quiz 1', unitCode: 'ACC100', days: 1 },
        { id: 'c', title: 'Essay', unitCode: 'GBU100', days: 0 },
        { id: 'd', title: 'Old', unitCode: 'GBU100', days: -2 },
      ],
    })
    expect(list.map((r) => r.text)).toEqual(['GBU100 Essay is today', 'ACC100 Quiz 1 is tomorrow', '12 flashcards are waiting for review today', "You haven't met today's study goal yet"])
  })

  it('follows the settings and waits until the evening for the goal', () => {
    expect(reminders(on, base).map((r) => r.id)).toEqual(['due'])
    expect(reminders({ ...on, remindDue: false }, { ...base, hour: 20 }).map((r) => r.id)).toEqual(['goal'])
    expect(reminders({ ...on, remindGoal: false }, { ...base, cardsLeft: 1, hour: 20 }).map((r) => r.text)).toEqual(['1 flashcard is waiting for review today'])
    expect(reminders({ ...on, remindAssessmentDays: 0 }, { ...base, cardsLeft: 0, assessments: [{ id: 'a', title: 'Q', unitCode: 'X', days: 0 }] })).toEqual([])
    expect(reminders(on, { ...base, cardsLeft: 0, goalMet: true, hour: 22 })).toEqual([])
  })

  it('a closed reminder stays closed until tomorrow, and each browser alert shows once a day', () => {
    dismiss('2026-12-01', 'due')
    expect(dismissedToday('2026-12-01').has('due')).toBe(true)
    expect(dismissedToday('2026-12-02').size).toBe(0)
    const list = reminders(on, { ...base, hour: 20 })
    expect(takeUnalerted('2026-12-01', list)).toHaveLength(2)
    expect(takeUnalerted('2026-12-01', list)).toHaveLength(0)
    expect(takeUnalerted('2026-12-02', list)).toHaveLength(2)
  })
})
