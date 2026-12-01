import { escapeInline, inlineToText, parseInline } from './inlineParse'

describe('parseInline', () => {
  it('handles nesting and escapes', () => {
    expect(parseInline('**bold *both***')).toEqual([{ t: 'b', c: [{ t: 'text', v: 'bold ' }, { t: 'i', c: [{ t: 'text', v: 'both' }] }] }])
    expect(inlineToText('5 \\* 3 \\~ 4')).toBe('5 * 3 ~ 4')
  })
  it('treats unmatched markers as text', () => {
    expect(inlineToText('a * b and x^ y')).toBe('a * b and x^ y')
    expect(parseInline('a * b')).toEqual([{ t: 'text', v: 'a * b' }])
  })
  it('parses tags and links', () => {
    expect(parseInline('{{sky:A+}}')).toEqual([{ t: 'tag', tone: 'sky', c: [{ t: 'text', v: 'A+' }] }])
    expect(parseInline('[see](/units/eco100)')).toEqual([{ t: 'link', href: '/units/eco100', c: [{ t: 'text', v: 'see' }] }])
  })
  it('escapeInline round-trips any text', () => {
    for (const s of ['~$5 *approx* [1] {x} ^2 `c` \\', 'Price (P) × quantity (Q)', '**not bold**']) expect(inlineToText(escapeInline(s))).toBe(s)
  })
})
