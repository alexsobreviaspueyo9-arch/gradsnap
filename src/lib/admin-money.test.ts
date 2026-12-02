import { describe, it, expect } from 'vitest'
import { sessionMoney, sumMoney } from './admin-money'

// $100 session, $6 client fee, 15% platform fee ($15), net $85.
const row = { gross_cents: 10000, client_fee_cents: 600, platform_fee_cents: 1500, net_cents: 8500 }

describe('sessionMoney', () => {
  it('splits client total, payout and commission', () => {
    const m = sessionMoney(row)
    expect(m.totalPaid).toBe(106) // 100 + 6
    expect(m.payout).toBe(85) // net
    expect(m.commission).toBe(21) // 6 client fee + 15 platform fee
  })

  it('derives net when missing', () => {
    expect(sessionMoney({ gross_cents: 10000, client_fee_cents: 600, platform_fee_cents: 1500, net_cents: null }).payout).toBe(85)
  })
})

describe('sumMoney', () => {
  it('totals ledger rows', () => {
    const t = sumMoney([row, row])
    expect(t.gross).toBe(200)
    expect(t.commission).toBe(42)
    expect(t.payout).toBe(170)
  })
})
