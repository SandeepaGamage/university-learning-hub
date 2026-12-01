/** Accounting number format: 1,250 / 1,250.50, negatives in brackets. Strings are shown as written. */
export function money(v: number | string | null | undefined, { dollar = false, dp }: { dollar?: boolean; dp?: number } = {}): string {
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'string') return v
  const d = dp ?? (Number.isInteger(v) ? 0 : 2)
  const s = Math.abs(v).toLocaleString('en-AU', { minimumFractionDigits: d, maximumFractionDigits: d })
  return `${v < 0 ? '(' : ''}${dollar ? '$' : ''}${s}${v < 0 ? ')' : ''}`
}
