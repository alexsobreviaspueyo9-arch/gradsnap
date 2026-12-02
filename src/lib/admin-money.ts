// Money for the admin views comes straight from payout_ledger (cents) and is
// only converted to dollars for display — never recomputed in the UI.
export type LedgerCents = {
  gross_cents: number | null
  client_fee_cents: number | null
  platform_fee_cents: number | null
  net_cents: number | null
}

export type SessionMoney = {
  totalPaid: number // what the client paid: session + client fee
  payout: number // what the photographer receives: net
  commission: number // GradSnap's cut: client fee + 15% platform fee
}

export function sessionMoney(l: LedgerCents): SessionMoney {
  const gross = l.gross_cents ?? 0
  const clientFee = l.client_fee_cents ?? 0
  const platformFee = l.platform_fee_cents ?? 0
  const net = l.net_cents ?? gross - platformFee
  return {
    totalPaid: (gross + clientFee) / 100,
    payout: net / 100,
    commission: (clientFee + platformFee) / 100,
  }
}

// Sum a set of ledger rows into the admin earnings/summary totals.
export function sumMoney(rows: LedgerCents[]): SessionMoney & { gross: number } {
  return rows.reduce(
    (acc, l) => {
      const m = sessionMoney(l)
      return {
        gross: acc.gross + (l.gross_cents ?? 0) / 100,
        totalPaid: acc.totalPaid + m.totalPaid,
        payout: acc.payout + m.payout,
        commission: acc.commission + m.commission,
      }
    },
    { gross: 0, totalPaid: 0, payout: 0, commission: 0 }
  )
}
