'use server'

import { createClient } from '@/lib/supabase/server'

type ReserveResult = { error: string } | { ok: true; checkoutUrl: string | null }

// Reserve a slot: place a 10-minute hold, then (Phase 3) open Stripe Checkout.
// Dormant until PAYMENTS_ENABLED — no hold is created and nothing is charged.
export async function reserveSession(slotId: string): Promise<ReserveResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }

  if (process.env.PAYMENTS_ENABLED !== 'true') {
    // Dormant: do not hold the slot or create a session.
    return { error: 'Payments open soon. Reserving will be available then.' }
  }

  // Phase 3 (payments live): hold_slot + Stripe Checkout Session here.
  const { error } = await supabase.rpc('hold_slot', { p_slot_id: slotId })
  if (error) return { error: error.message }
  return { ok: true, checkoutUrl: null }
}
