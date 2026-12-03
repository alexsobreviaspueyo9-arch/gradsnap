import { describe, expect, it } from 'vitest'
import { buildDraft, draftTechniqueTags, type DraftConfig } from './messages'
import { validateDraft } from './facts'

const config: DraftConfig = {
  senderName: 'Anthony',
  senderAddress: '123 Main St, Blacksburg, VA',
  signupLink: 'https://gradsnap.app/fotografos?src=email',
}

describe('buildDraft', () => {
  it('email carries the offer, ask, link and full footer', () => {
    const { subject, body } = buildDraft({ name: 'Jane Doe', note: 'your campus sunset shots are great', channel: 'email', variant: 'A', config })
    expect(subject).toBeTruthy()
    expect(body).toContain('15%')
    expect(body).toContain('February 22')
    expect(body).toContain('10 minutes')
    expect(body).toContain(config.signupLink)
    expect(body).toContain(config.senderName)
    expect(body).toContain(config.senderAddress)
    expect(body.toLowerCase()).toContain('stop')
  })

  it('instagram DM has no subject, no physical address, and an opt-out line', () => {
    const { subject, body } = buildDraft({ name: '@janephoto', channel: 'instagram', variant: 'B', config })
    expect(subject).toBeNull()
    expect(body).not.toContain(config.senderAddress)
    expect(body.toLowerCase()).toContain('stop')
  })

  it('variants A and B differ', () => {
    const a = buildDraft({ name: 'Jane', note: 'x', channel: 'email', variant: 'A', config }).body
    const b = buildDraft({ name: 'Jane', note: 'x', channel: 'email', variant: 'B', config }).body
    expect(a).not.toBe(b)
  })

  it('personalizes with the fit note and falls back when absent', () => {
    const withNote = buildDraft({ name: 'Jane', note: 'your senior sessions downtown', channel: 'email', variant: 'A', config }).body
    const without = buildDraft({ name: 'Jane', note: null, channel: 'email', variant: 'A', config }).body
    expect(withNote).toContain('senior sessions downtown')
    expect(without).toContain('caught our eye')
  })

  it('a follow-up is shorter and references the deadline', () => {
    const { body } = buildDraft({ name: 'Jane Doe', channel: 'email', variant: 'A', followUpNumber: 1, config })
    expect(body).toContain('February 22')
    expect(body).toContain('Jane')
  })

  it('every first-contact template passes validateDraft and sits in 90-160 words', () => {
    for (const channel of ['email', 'instagram'] as const) {
      for (const variant of ['A', 'B'] as const) {
        const { body } = buildDraft({ name: 'Sam', note: 'your group graduation shots', channel, variant, config })
        expect(validateDraft(body)).toEqual({ ok: true, reasons: [] })
        const words = body.split(/\s+/).filter(Boolean).length
        expect(words).toBeGreaterThanOrEqual(90)
        expect(words).toBeLessThanOrEqual(160)
      }
    }
  })

  it('exposes technique tags per variant', () => {
    expect(draftTechniqueTags('A')).toContain('clarity')
    expect(draftTechniqueTags('B')).toContain('liking')
  })
})
