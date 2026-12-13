import { describe, expect, it } from 'vitest'
import { dateKey, monthDays, weekDays } from '@/lib/calendar'

describe('Local calendar', () => {
  it('starts each week on Monday and crosses the year boundary', () => {
    const week = weekDays(new Date(2027, 0, 1))
    expect(week.map(dateKey)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ])
  })
  it('renders leap day and complete calendar rows', () => {
    const days = monthDays(new Date(2024, 1, 1))
    expect(days.map(dateKey)).toContain('2024-02-29')
    expect(days.length % 7).toBe(0)
    expect(days[0].getDay()).toBe(1)
    expect(days.at(-1)?.getDay()).toBe(0)
  })
})
