import { describe, expect, it } from 'vitest'
import { rank, DEFAULT_WEIGHTS, type RankablePhotographer, type RankConfig } from './score'

const config: RankConfig = { weights: DEFAULT_WEIGHTS }

function p(id: string, over: Partial<RankablePhotographer> = {}): RankablePhotographer {
  return {
    id,
    hasMatchingSlot: true,
    rating: null,
    responseHours: null,
    recentImpressions: 0,
    recentCancellations: 0,
    ...over,
  }
}

const ids = (list: RankablePhotographer[]) => list.map((x) => x.id)

describe('rank — hard filter', () => {
  it('drops photographers with no matching slot and hidden ones', () => {
    const out = rank([p('a'), p('b', { hasMatchingSlot: false }), p('c', { override: { hidden: true } })], config, 'seed')
    expect(ids(out)).toEqual(['a'])
  })
})

describe('rank — determinism and stability', () => {
  it('is deterministic for the same input and seed', () => {
    const input = [p('a'), p('b'), p('c'), p('d')]
    expect(ids(rank(input, config, 'day1'))).toEqual(ids(rank(input, config, 'day1')))
  })

  it('keeps order stable within a seed but can rotate across seeds', () => {
    const input = [p('a'), p('b'), p('c'), p('d'), p('e')]
    const day1 = ids(rank(input, config, 'day1'))
    const day2 = ids(rank(input, config, 'day2'))
    expect(day1).toEqual(ids(rank(input, config, 'day1'))) // stable
    expect(day1).not.toEqual(day2) // rotates (all tied → tiebreak differs)
  })
})

describe('rank — signals', () => {
  it('ranks less-exposed photographers higher (fairness)', () => {
    const out = rank([p('seen', { recentImpressions: 100 }), p('fresh', { recentImpressions: 0 })], config, 's')
    expect(ids(out)).toEqual(['fresh', 'seen'])
  })

  it('ranks fewer recent cancellations higher (reliability)', () => {
    const out = rank([p('flaky', { recentCancellations: 5 }), p('solid', { recentCancellations: 0 })], config, 's')
    expect(ids(out)).toEqual(['solid', 'flaky'])
  })

  it('rewards a higher rating and ignores missing ratings', () => {
    const out = rank([p('low', { rating: 2 }), p('high', { rating: 5 }), p('none')], config, 's')
    expect(ids(out)[0]).toBe('high')
  })

  it('pins sort first regardless of score', () => {
    const out = rank(
      [p('best', { rating: 5, recentImpressions: 0 }), p('pinned', { rating: 1, recentImpressions: 100, override: { pin: true } })],
      config,
      's'
    )
    expect(ids(out)[0]).toBe('pinned')
  })

  it('an admin boost lifts a photographer up', () => {
    const base = [p('a', { recentImpressions: 100 }), p('b', { recentImpressions: 0 })]
    expect(ids(rank(base, config, 's'))).toEqual(['b', 'a'])
    const boosted = [p('a', { recentImpressions: 100, override: { boost: 1 } }), p('b', { recentImpressions: 0 })]
    expect(ids(rank(boosted, config, 's'))).toEqual(['a', 'b'])
  })
})
