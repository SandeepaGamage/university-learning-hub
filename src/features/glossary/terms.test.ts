import { describe, expect, it } from 'vitest'
import type { Block } from '@/content/schema/blocks'
import { markTerms, splitTerms, termForms, type GlossaryTerm } from './terms'

const term = (t: string, week = 1): GlossaryTerm => ({ key: `${t}-${week}`, term: t, definition: `Meaning of ${t}`, week })
const p = (text: string): Block => ({ type: 'paragraph', text })
const marked = (blocks: Block[], glossary: GlossaryTerm[], week = 1) =>
  [...markTerms(blocks, glossary, week)].flatMap(([text, hits]) => splitTerms(text, hits, new Set()).filter((x) => typeof x !== 'string'))

describe('glossary words in lessons', () => {
  it('looks for the name and the abbreviation of a term', () => {
    expect(termForms('Price elasticity of demand (PED)')).toEqual(['Price elasticity of demand', 'PED'])
    expect(termForms('Demand (in a market)')).toEqual(['Demand'])
  })

  it('marks a word once, where it first appears, in any case and as a plural', () => {
    const hits = marked([p('Many Assets are listed. An asset is owned.'), p('Another asset.')], [term('Asset')])
    expect(hits.map((h) => (h as { text: string }).text)).toEqual(['Assets'])
  })

  it('prefers the longer term and leaves parts of words alone', () => {
    const hits = marked([p('The law of demand is on demanding days.')], [term('Demand'), term('Law of demand')])
    expect(hits.map((h) => (h as { text: string }).text)).toEqual(['law of demand'])
  })

  it('does not mark words inside links or headings', () => {
    expect(marked([p('See [demand](/units/eco100/lessons/x).'), { type: 'heading', level: 3, text: 'Demand' }], [term('Demand')])).toEqual([])
  })

  it('uses the meaning from the lesson’s own week, or the latest one before it', () => {
    const glossary = [term('Cost', 1), term('Cost', 3), term('Cost', 5)]
    expect(marked([p('A cost.')], glossary, 4)).toMatchObject([{ term: { week: 3 } }])
  })
})
