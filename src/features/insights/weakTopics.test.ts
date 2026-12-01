import { groupRows, statsFromAnswers } from './weakTopics'

describe('weak topics', () => {
  const groups = [
    { id: 'w1', label: 'Topic 1', revise: '/w/1', keys: ['a', 'b', 'c'] },
    { id: 'w2', label: 'Topic 2', revise: '/w/2', keys: ['d', 'e'] },
    { id: 'w3', label: 'Topic 3', revise: '/w/3', keys: ['f'] },
    { id: 'w4', label: 'Topic 4', revise: '/w/4', keys: ['g'] },
  ]
  const stats = {
    a: [3, 1, false] as [number, number, boolean],
    b: [2, 1, true] as [number, number, boolean],
    d: [4, 4, true] as [number, number, boolean],
    f: [1, 0, false] as [number, number, boolean],
  }

  it('works out accuracy, weakest first, and only calls a group weak with enough answers', () => {
    const rows = groupRows(groups, stats)
    expect(rows.map((r) => r.id)).toEqual(['w1', 'w2', 'w3', 'w4'])
    expect(rows[0]).toMatchObject({
      answers: 5,
      right: 2,
      accuracy: 40,
      questionsTried: 2,
      questionsTotal: 3,
      wrongKeys: ['a'],
      weak: true,
    })
    expect(rows[1]).toMatchObject({ accuracy: 100, weak: false })
    // One wrong answer is not enough to call a topic weak.
    expect(rows[2]).toMatchObject({ accuracy: 0, answers: 1, weak: false })
    expect(rows[3]).toMatchObject({ accuracy: null, weak: false })
  })

  it('uses the last answer on this device when signed out', () => {
    const now = Date.now()
    expect(
      statsFromAnswers(
        {
          a: { correct: false, at: now },
          b: { correct: true, at: now - 10 * 86_400_000 },
        },
        now - 86_400_000,
      ),
    ).toEqual({ a: [1, 0, false] })
  })
})
