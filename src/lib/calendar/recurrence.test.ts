import { describe, it, expect } from 'vitest'
import { buildRRule, weekdayIndex, weeklyLabel, monthlyLabel } from './recurrence'

// 2026-03-28 is a Saturday.
const SAT = { year: 2026, month: 3, day: 28 }

describe('buildRRule', () => {
  it('returns null for no repeat', () => {
    expect(buildRRule({ kind: 'none' }, SAT)).toBeNull()
  })

  it('builds daily', () => {
    expect(buildRRule({ kind: 'daily' }, SAT)).toBe('FREQ=DAILY')
  })

  it('builds weekly on the start weekday', () => {
    expect(buildRRule({ kind: 'weekly' }, SAT)).toBe('FREQ=WEEKLY;BYDAY=SA')
  })

  it('builds monthly on the start day-of-month', () => {
    expect(buildRRule({ kind: 'monthly' }, SAT)).toBe('FREQ=MONTHLY;BYMONTHDAY=28')
  })

  it('builds custom every N days, ends never', () => {
    expect(
      buildRRule({ kind: 'custom', unit: 'day', interval: 3, end: { type: 'never' } }, SAT),
    ).toBe('FREQ=DAILY;INTERVAL=3')
  })

  it('builds custom every N weeks with COUNT', () => {
    expect(
      buildRRule({ kind: 'custom', unit: 'week', interval: 2, end: { type: 'after', count: 5 } }, SAT),
    ).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=SA;COUNT=5')
  })

  it('builds custom with UNTIL date', () => {
    expect(
      buildRRule(
        { kind: 'custom', unit: 'day', interval: 1, end: { type: 'on', date: '2026-06-30' } },
        SAT,
      ),
    ).toBe('FREQ=DAILY;INTERVAL=1;UNTIL=20260630T235959')
  })

  it('clamps interval to at least 1', () => {
    expect(
      buildRRule({ kind: 'custom', unit: 'day', interval: 0, end: { type: 'never' } }, SAT),
    ).toBe('FREQ=DAILY;INTERVAL=1')
  })
})

describe('weekday helpers', () => {
  it('maps Monday to 0 and Sunday to 6', () => {
    expect(weekdayIndex({ year: 2026, month: 3, day: 30 })).toBe(0) // Monday
    expect(weekdayIndex({ year: 2026, month: 3, day: 29 })).toBe(6) // Sunday
  })

  it('labels', () => {
    expect(weeklyLabel(SAT)).toBe('Weekly on Saturday')
    expect(monthlyLabel(SAT)).toBe('Monthly on day 28')
  })
})
