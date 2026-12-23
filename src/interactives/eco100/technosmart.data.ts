/** The TechnoSmart case (ECO100 Assessment 2): prices in dollars, units in millions, shares in %. */
export interface Brand {
  id: string
  name: string
  /** Null when the brand was not in the market in Quarter 1. */
  p1: number | null
  q1: number
  s1: number
  p2: number
  q2: number
  s2: number
  /** Price elasticity of demand, given in the case. */
  ped: number
}

export const CASE: Brand[] = [
  { id: 'apple', name: 'Apple', p1: 1200, q1: 50, s1: 35, p2: 1150, q2: 45, s2: 30, ped: -0.4 },
  { id: 'samsung', name: 'Samsung', p1: 900, q1: 40, s1: 28, p2: 850, q2: 38, s2: 25, ped: -0.6 },
  { id: 'xiaomi', name: 'Xiaomi', p1: 500, q1: 30, s1: 21, p2: 480, q2: 28, s2: 20, ped: -1.2 },
  { id: 'techno', name: 'TechnoSmart', p1: null, q1: 0, s1: 0, p2: 400, q2: 22, s2: 15, ped: -1.3 },
  { id: 'other', name: 'Other brands', p1: 300, q1: 20, s1: 16, p2: 300, q2: 17, s2: 10, ped: -1.5 },
]
export const brand = (id: string) => CASE.find((b) => b.id === id)!

/** Ordinary percentage change: divides by the old value. */
export const pct = (a: number, b: number) => ((b - a) / a) * 100
/** Midpoint percentage change: divides by the average of the two values. */
export const mid = (a: number, b: number) => ((b - a) / ((a + b) / 2)) * 100
/** Revenue change (%) from a price change and a quantity change, both in %. */
export const revenueChange = (dp: number, dq: number) => ((1 + dp / 100) * (1 + dq / 100) - 1) * 100

/** "+1.7%" or "−4.3%", with a real minus sign. */
export function signed(n: number, digits = 1, unit = '%') {
  const v = Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}${unit}`
}
export const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
export const plain = (n: number) => String(n).replace('-', '−')
export const possessive = (name: string) => name + (name.endsWith('s') ? '’' : '’s')

/** The parts of a brand's change between the quarters, as on slide 9. */
export function split(b: Brand) {
  const dp = mid(b.p1!, b.p2)
  const observed = mid(b.q1, b.q2)
  const priceOnly = b.ped * dp
  return { dp, observed, priceOnly, shift: observed - priceOnly, revenueAlone: revenueChange(dp, priceOnly) }
}
export type CheckResult = 'empty' | 'correct' | 'sign' | 'ordinary' | 'fraction' | 'wrong'
/** Marks a typed midpoint percentage and recognises the usual slips. */
export function checkMidpoint(raw: string, a: number, b: number): CheckResult {
  const v = parseFloat(raw.trim().replace(/[−–]/g, '-').replace('%', ''))
  if (Number.isNaN(v)) return 'empty'
  const target = mid(a, b)
  if (Math.abs(v - target) < 0.11 && Math.abs(v - target) <= Math.abs(v - pct(a, b))) return 'correct'
  if (Math.abs(v + target) < 0.11) return 'sign'
  if (Math.abs(v - pct(a, b)) < 0.06) return 'ordinary'
  if (Math.abs(v - target / 100) < 0.002) return 'fraction'
  return 'wrong'
}
