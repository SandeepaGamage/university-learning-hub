import { findAnchor, makeAnchor, snapToWords } from './anchor'

const lesson = 'Scarcity means our wants are greater than our resources. Because of scarcity, we must choose. Every choice has an opportunity cost.'

describe('highlight anchors', () => {
  it('trims spaces from a selection and keeps context before and after', () => {
    // The selection includes the space before the words and the space after "choose." is not reached.
    const start = lesson.indexOf(' we must choose')
    const a = makeAnchor(lesson, start, start + ' we must choose'.length)
    expect(a.quote).toBe('we must choose')
    expect(a.prefix.endsWith('Because of scarcity, ')).toBe(true)
    expect(a.suffix.startsWith('. Every choice')).toBe(true)
  })

  it('finds the same words again in an unchanged lesson', () => {
    const s = lesson.indexOf('opportunity cost')
    const a = makeAnchor(lesson, s, s + 'opportunity cost'.length)
    expect(findAnchor(lesson, a, true)).toEqual({ start: s, end: s + 'opportunity cost'.length })
  })

  it('picks the right copy of a repeated word by its context', () => {
    const second = lesson.indexOf('scarcity,')
    const a = makeAnchor(lesson, second, second + 'scarcity'.length)
    // Without the context, the first "scarcity" (capital S) would not match anyway; use "our".
    const ours = [...lesson.matchAll(/our/g)].map((m) => m.index!)
    const b = makeAnchor(lesson, ours[1], ours[1] + 3)
    expect(findAnchor(lesson, a, true)!.start).toBe(second)
    expect(findAnchor(lesson, b, true)!.start).toBe(ours[1])
  })

  it('follows the words when text is added earlier in an updated lesson', () => {
    const s = lesson.indexOf('we must choose')
    const a = makeAnchor(lesson, s, s + 'we must choose'.length)
    const updated = 'New intro sentence added by the lecturer. ' + lesson
    expect(findAnchor(updated, a, false)).toEqual({ start: updated.indexOf('we must choose'), end: updated.indexOf('we must choose') + 14 })
  })

  it('reports "text changed" when the words are gone', () => {
    const s = lesson.indexOf('we must choose')
    const a = makeAnchor(lesson, s, s + 'we must choose'.length)
    expect(findAnchor(lesson.replace('we must choose', 'we have to choose'), a, false)).toBeNull()
  })

  it('does not guess between copies of a short phrase whose surroundings changed', () => {
    const s = lesson.indexOf('choice')
    const a = makeAnchor(lesson, s, s + 'choice'.length)
    const rewritten = 'A choice is needed. Another choice follows.'
    expect(findAnchor(rewritten, a, false)).toBeNull()
    // In the same version, the nearest best match is trusted.
    expect(findAnchor(rewritten, a, true)).not.toBeNull()
  })

  it('widens a selection that stops part-way through a word', () => {
    const t = 'Your lecture gives two definitions.'
    expect(snapToWords(t, 2, t.indexOf('defi') + 4)).toEqual([0, t.indexOf('.')])
    // A selection that already ends at a word boundary is left alone.
    expect(snapToWords(t, 5, 12)).toEqual([5, 12])
  })
})
