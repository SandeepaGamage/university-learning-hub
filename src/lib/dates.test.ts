import { addDays, dayKey, dayStart, daysBetween, formatDate, formatTime, isValidTimeZone } from './dates'

describe('calendar days in a chosen time zone', () => {
  // 2026-12-01 13:30 UTC is already 2 December in Sydney (UTC+11) but still 1 December in New York.
  const t = Date.UTC(2026, 11, 1, 13, 30)

  it('the same moment can be different days in different places', () => {
    expect(dayKey(t, 'UTC')).toBe('2026-12-01')
    expect(dayKey(t, 'Australia/Sydney')).toBe('2026-12-02')
    expect(dayKey(t, 'America/New_York')).toBe('2026-12-01')
    expect(dayKey(t, 'Asia/Colombo')).toBe('2026-12-01')
  })

  it('finds local midnight', () => {
    expect(dayStart('2026-12-02', 'Australia/Sydney')).toBe(Date.UTC(2026, 11, 1, 13, 0))
    expect(dayStart('2026-12-01', 'Asia/Colombo')).toBe(Date.UTC(2026, 10, 30, 18, 30))
    expect(dayStart('2026-12-01', 'UTC')).toBe(Date.UTC(2026, 11, 1))
  })

  it('handles daylight-saving days (23 and 25 hours long)', () => {
    // Sydney clocks go forward on 4 October 2026 and back on 5 April 2026.
    const start = dayStart('2026-10-04', 'Australia/Sydney')
    const next = dayStart('2026-10-05', 'Australia/Sydney')
    expect((next - start) / 3_600_000).toBe(23)
    expect((dayStart('2026-04-06', 'Australia/Sydney') - dayStart('2026-04-05', 'Australia/Sydney')) / 3_600_000).toBe(25)
    expect(dayKey(start, 'Australia/Sydney')).toBe('2026-10-04')
    expect(dayKey(start - 1, 'Australia/Sydney')).toBe('2026-10-03')
  })

  it('counts calendar days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(daysBetween('2026-12-01', '2026-12-15')).toBe(14)
    expect(daysBetween('2026-12-15', '2026-12-01')).toBe(-14)
  })

  it('writes dates and times in the chosen format', () => {
    const m = Date.UTC(2026, 11, 31, 6, 5)
    expect(formatDate(m, 'UTC', 'dmy')).toBe('31/12/2026')
    expect(formatDate(m, 'UTC', 'mdy')).toBe('12/31/2026')
    expect(formatDate(m, 'UTC', 'ymd')).toBe('2026-12-31')
    expect(formatTime(m, 'UTC', '24h')).toMatch(/06:05/)
    expect(formatTime(m, 'UTC', '12h')).toMatch(/6:05\s?(am|AM|a\.m\.)/)
  })

  it('rejects made-up time zones', () => {
    expect(isValidTimeZone('Australia/Sydney')).toBe(true)
    expect(isValidTimeZone('Mars/Olympus')).toBe(false)
    expect(isValidTimeZone(42)).toBe(false)
  })
})
