import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CASE, brand, checkMidpoint, revenueChange, split } from './technosmart.data'
import { paceComment, practice, withNames } from './rehearsal'
import { DemandSplit, MidpointRebuild, PricingManager } from './TechnoSmart'
import { SlideRehearsal } from './Presentation'

const r1 = (n: number) => Number(n.toFixed(1))

describe('TechnoSmart case numbers', () => {
  it('match slide 9 and the revenue effects on slide 10', () => {
    const rows = ['apple', 'samsung', 'xiaomi'].map((id) => {
      const s = split(brand(id))
      return [s.dp, s.observed, s.priceOnly, s.shift, s.revenueAlone].map(r1)
    })
    expect(rows).toEqual([
      [-4.3, -10.5, 1.7, -12.2, -2.6],
      [-5.7, -5.1, 3.4, -8.6, -2.5],
      [-4.1, -6.9, 4.9, -11.8, 0.6],
    ])
    expect(r1(revenueChange(-1, 1.3))).toBe(0.3)
  })

  it('add up to the totals in the case', () => {
    const sum = (f: (b: (typeof CASE)[number]) => number) => CASE.reduce((n, b) => n + f(b), 0)
    expect([sum((b) => b.q1), sum((b) => b.q2), sum((b) => b.s1), sum((b) => b.s2)]).toEqual([140, 150, 100, 100])
    expect([sum((b) => (b.p1 ?? 0) * b.q1), sum((b) => b.p2 * b.q2)]).toEqual([117000, 111390])
  })

  it('recognise the usual midpoint slips', () => {
    expect(checkMidpoint('−5.7%', 900, 850)).toBe('correct')
    expect(checkMidpoint('5.7', 900, 850)).toBe('sign')
    expect(checkMidpoint('-5.6', 900, 850)).toBe('ordinary')
    expect(checkMidpoint('-0.057', 900, 850)).toBe('fraction')
    expect(checkMidpoint('-50', 900, 850)).toBe('wrong')
    expect(checkMidpoint('', 900, 850)).toBe('empty')
  })
})

describe('TechnoSmart tools', () => {
  it('steps through the demand split to the slide 9 answer', () => {
    render(<DemandSplit />)
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
    expect(screen.getByText('−12.2 points')).toBeInTheDocument()
  })

  it('marks the rebuilt table', () => {
    render(<MidpointRebuild />)
    fireEvent.change(screen.getAllByLabelText(/% change in price/)[0], { target: { value: '-5.7' } })
    fireEvent.click(screen.getByRole('button', { name: 'Check Samsung' }))
    expect(screen.getByText(/Correct. −5.7%/)).toBeInTheDocument()
    expect(screen.getByText('Type a number first.')).toBeInTheDocument()
  })

  it('shows a price war when rivals copy a cut', () => {
    render(<PricingManager />)
    fireEvent.click(screen.getByRole('button', { name: 'Rivals copy you' }))
    expect(screen.getByText(/That is a price war/)).toBeInTheDocument()
  })
})

describe('presentation practice', () => {
  it('puts names into the script literally', () => {
    expect(withNames('Thanks, {prev}. Over to {next}.', { prev: 'A*b*', next: '' })).toBe('Thanks, A\\*b\\*. Over to \\[next speaker\\].')
  })

  it('comments on pace', () => {
    expect([paceComment(250, 250), paceComment(290, 250), paceComment(180, 250)].map((s) => s.split('.')[0])).toEqual(['Good pace', 'A little long', 'Quite fast'])
  })

  it('moves through the slides, and keeps ticks on this device', () => {
    const slide = (n: 8 | 9) => ({ slide: n, alt: `Picture ${n}`, seconds: 10, keys: ['key'], say: [`Script ${n}`], next: 'Go on' })
    render(<SlideRehearsal slides={[slide(8), slide(9)]} checklist={[{ title: 'Content', items: [{ id: 'content-1', text: 'I can define PED' }] }]} />)
    expect(screen.getByText('Script 8')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next: slide 9' }))
    expect(screen.getByText('Script 9')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(screen.getByRole('status')).toHaveTextContent('Start timer')
    expect(practice.get().runs).toHaveLength(0)
    fireEvent.click(screen.getByLabelText('I can define PED'))
    expect(JSON.parse(localStorage.getItem('ulh.eco100.presentation.v1')!).ticks).toEqual({ 'content-1': true })
  })
})
