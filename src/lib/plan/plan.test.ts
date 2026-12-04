import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { parsePlan, taskKey, unescapeMd } from './parse'
import { planWrites, runSync, type PlanIO } from './sync-core'
import { docToMarkdown } from './google-doc'
import { countNew, pickCurrentWeek, nyToday } from './view'

const fixture = readFileSync(new URL('../../../__fixtures__/plan.md', import.meta.url), 'utf8')
const plan = parsePlan(fixture, 2026)

describe('parsePlan on the fixture', () => {
  it('reads the weeks with goals and dates', () => {
    expect(plan.weeks).toHaveLength(4)
    expect(plan.weeks[0]).toEqual({
      week: 1,
      label: 'Dec 7 to 13',
      start_date: '2026-12-07',
      end_date: '2026-12-13',
      goal: 'kickoff done, tools set up. Nobody works on weekends.',
    })
    expect(plan.weeks[2].goal).toBe('Gate 2 prepared.')
  })

  it('rolls the year over from Dec to Jan', () => {
    expect(plan.weeks[1]).toMatchObject({ start_date: '2026-12-28', end_date: '2027-01-03' })
    expect(plan.weeks[2].start_date).toBe('2027-01-04')
    expect(plan.weeks[3]).toMatchObject({ start_date: '2027-03-29', end_date: '2027-04-04' })
  })

  it('assigns tasks to persons with steps', () => {
    const week1 = plan.tasks.filter((t) => t.week === 1)
    expect(week1.filter((t) => t.person === 'anthony').map((t) => t.title)).toEqual(['Book the kickoff call', 'Order supplies'])
    expect(week1.filter((t) => t.person === 'alex')).toHaveLength(3)
    const call = week1.find((t) => t.title === 'Book the kickoff call')!
    expect(call.steps).toHaveLength(3)
    expect(plan.tasks.find((t) => t.title === 'Write the readme (about 3 hours)')?.position).toBe(2)
    expect(plan.tasks).toHaveLength(11) // the Standing rules bullet is ignored
  })

  it('takes the due chip from a Due bullet or the title', () => {
    expect(plan.tasks.find((t) => t.title === 'Draft the spec')).toMatchObject({ due: 'Dec 12', steps: ['Write one page.'] })
    expect(plan.tasks.find((t) => t.title === 'Order supplies')?.due).toBe('by Dec 11')
    expect(plan.tasks.find((t) => t.title === 'Go/no-go checklist')?.due).toBe('Feb 19')
    expect(plan.tasks.find((t) => t.title === 'Close the first deal')?.due).toBe('done by Apr 2')
    expect(plan.tasks.find((t) => t.title.startsWith('Write the readme'))?.due).toBeNull() // "(about 3 hours)"
  })

  it('unescapes markdown', () => {
    expect(plan.tasks.find((t) => t.title === 'Order supplies')!.steps[0]).toBe('Spend at most $100 on supplies.')
    expect(plan.tasks.find((t) => t.title === 'Set up the repo')!.steps[1]).toBe('Set total = price + fee in the config_file.')
    expect(unescapeMd('flag PAYMENTS\\_ENABLED\\.  \\')).toBe('flag PAYMENTS_ENABLED.')
  })

  it('reads the gates from the Summary', () => {
    expect(plan.gates).toHaveLength(3)
    expect(plan.gates[0]).toEqual({ n: 1, date: '2026-12-18', text: 'prototype approved by both founders', owner: 'Alex' })
    expect(plan.gates[1]).toMatchObject({ date: '2027-01-22', owner: 'Alex and Anthony' })
    expect(plan.gates[2]).toMatchObject({ date: '2027-04-02', text: 'first paying customer' })
  })
})

describe('parsePlan tolerance', () => {
  const md = [
    '## Weekly plan',
    '### Week 9 :  Dec 30 - Jan 5',
    'Goal: first line',
    'continues here.',
    '#### alex',
    '**Ship it (by Jan 2)**',
    '- step one',
    '* Due: Friday',
    '> * step two',
  ].join('\n')

  it('accepts "-" ranges, no bold, lowercase names, and a Due bullet', () => {
    const p = parsePlan(md, 2026)
    expect(p.weeks[0]).toMatchObject({ week: 9, start_date: '2026-12-30', end_date: '2027-01-05', goal: 'first line continues here.' })
    expect(p.tasks[0]).toMatchObject({ person: 'alex', title: 'Ship it (by Jan 2)', due: 'Friday', steps: ['step one', 'step two'] })
  })

  it('rebuilds the same lines from the Docs API', () => {
    const para = (text: string, extra: object = {}) => ({ paragraph: { elements: [{ textRun: { content: `${text}\n`, ...extra } }] } })
    const doc = {
      body: {
        content: [
          { paragraph: { ...para('Week 1: Dec 7 to 13').paragraph, paragraphStyle: { namedStyleType: 'HEADING_3' } } },
          para('Goal: ship.'),
          { paragraph: { ...para('Alex').paragraph, paragraphStyle: { namedStyleType: 'HEADING_4' } } },
          para('Task A', { textStyle: { bold: true } }),
          { paragraph: { ...para('do it').paragraph, bullet: {} } },
        ],
      },
    }
    const p = parsePlan(docToMarkdown(doc), 2026)
    expect(p.tasks).toEqual([expect.objectContaining({ week: 1, person: 'alex', title: 'Task A', steps: ['do it'] })])
  })
})

describe('task keys', () => {
  const md = (title: string, step: string) => `### Week 1: Dec 7 to 13\n#### Alex\n**${title}**\n* ${step}`
  it('stay the same when steps change', () => {
    expect(parsePlan(md('Write spec', 'a'), 2026).tasks[0].key).toBe(parsePlan(md('Write spec', 'b'), 2026).tasks[0].key)
    expect(taskKey(1, 'alex', 'Write  Spec')).toBe(taskKey(1, 'alex', 'write spec'))
  })
  it('change when the title changes', () => {
    expect(parsePlan(md('Write spec', 'a'), 2026).tasks[0].key).not.toBe(parsePlan(md('Write the spec', 'a'), 2026).tasks[0].key)
  })
})

describe('planWrites', () => {
  const now = '2026-12-04T12:00:00.000Z'
  const p = parsePlan('### Week 1: Dec 7 to 13\n#### Alex\n**A**\n**B**', 2026)
  const [a, b] = p.tasks

  it('inserts new tasks and the Monday row with first_seen_at', () => {
    const w = planWrites(p, [], now)
    expect(w.fresh.map((t) => t.key)).toEqual([a.key, b.key, 'week-1-monday'])
    expect(w.fresh[0].first_seen_at).toBe(now)
    expect(w.kept).toEqual([])
  })

  it('marks missing tasks removed and brings returning ones back', () => {
    const w = planWrites(p, [
      { key: a.key, status: 'removed' },
      { key: 'gone', status: 'active' },
      { key: 'gone-already', status: 'removed' },
    ], now)
    expect(w.removed).toEqual(['gone'])
    expect(w.kept).toEqual([expect.objectContaining({ key: a.key, status: 'active' })])
    expect(w.kept[0]).not.toHaveProperty('first_seen_at')
    expect(w.kept[0]).not.toHaveProperty('done')
  })
})

describe('runSync', () => {
  function fakeIO(markdown: string): PlanIO & { apply: ReturnType<typeof vi.fn>; recordError: ReturnType<typeof vi.fn> } {
    return {
      startYear: () => 2026,
      readState: async () => ({ docModifiedTime: 'old', tasks: [{ key: 'k', status: 'active' }] }),
      fetchModifiedTime: async () => 'new',
      fetchMarkdown: async () => markdown,
      apply: vi.fn(async () => undefined),
      markSynced: vi.fn(async () => undefined),
      recordError: vi.fn(async () => undefined),
    }
  }

  it('changes nothing and stores the error on an empty parse', async () => {
    const io = fakeIO('# Not a plan')
    const out = await runSync(io)
    expect(out.ok).toBe(false)
    expect(io.apply).not.toHaveBeenCalled()
    expect(io.markSynced).not.toHaveBeenCalled()
    expect(io.recordError).toHaveBeenCalledWith(expect.stringContaining('0 weeks'))
  })

  it('changes nothing when fetching throws', async () => {
    const io = { ...fakeIO(fixture), fetchMarkdown: async () => { throw new Error('boom') } }
    expect(await runSync(io)).toEqual({ ok: false, error: 'boom' })
    expect(io.apply).not.toHaveBeenCalled()
  })

  it('skips the export when modifiedTime is unchanged', async () => {
    const io = { ...fakeIO(fixture), fetchModifiedTime: async () => 'old', fetchMarkdown: vi.fn() }
    expect(await runSync(io)).toEqual({ ok: true, changed: false })
    expect(io.fetchMarkdown).not.toHaveBeenCalled()
    expect(io.apply).not.toHaveBeenCalled()
  })

  it('applies a good parse', async () => {
    const io = fakeIO(fixture)
    expect(await runSync(io)).toEqual({ ok: true, changed: true })
    expect(io.apply).toHaveBeenCalledOnce()
    expect(io.markSynced).toHaveBeenCalledWith('new', expect.any(String))
  })
})

describe('view helpers', () => {
  const weeks = plan.weeks
  it('picks the week containing today, else the nearest', () => {
    expect(pickCurrentWeek(weeks, '2026-12-10')).toBe(1)
    expect(pickCurrentWeek(weeks, '2027-01-01')).toBe(2)
    expect(pickCurrentWeek(weeks, '2026-12-15')).toBe(1) // gap: 2 days after week 1, 13 before week 2
    expect(pickCurrentWeek(weeks, '2026-12-22')).toBe(2)
    expect(pickCurrentWeek(weeks, '2026-12-04')).toBe(1)
    expect(pickCurrentWeek(weeks, '2027-08-01')).toBe(4)
    expect(pickCurrentWeek([], '2027-08-01')).toBeNull()
  })

  it('uses New York for today', () => {
    expect(nyToday(new Date('2026-12-07T03:00:00Z'))).toBe('2026-12-06')
  })

  it('counts tasks first seen after the admin last looked', () => {
    const t = (first_seen_at: string, person = 'alex') => ({ first_seen_at, person })
    const tasks = [t('2026-12-01T00:00:00Z'), t('2026-12-03T00:00:00Z'), t('2026-12-03T00:00:00Z', 'shared')]
    expect(countNew(tasks, '2026-12-02T00:00:00Z')).toBe(1)
    expect(countNew(tasks, '2026-12-04T00:00:00Z')).toBe(0)
    // No plan_seen row: the first sync counts as seen.
    expect(countNew([t('2026-12-01T00:00:00Z'), t('2026-12-01T00:00:00Z')], null)).toBe(0)
    expect(countNew(tasks, null)).toBe(1)
  })
})
