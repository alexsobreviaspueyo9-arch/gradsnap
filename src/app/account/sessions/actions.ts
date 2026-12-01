'use server'

import { createClient } from '@/lib/supabase/server'

export async function approveDelivery(bookingId: string): Promise<{ error: string } | { ok: true }> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('approve_delivery', { p_booking_id: bookingId, p_by: 'client' })
  if (error) return { error: error.message }
  return { ok: true }
}

export async function reportDeliveryIssue(
  bookingId: string,
  note: string,
): Promise<{ error: string } | { ok: true }> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('report_delivery_issue', {
    p_booking_id: bookingId,
    p_note: note,
  })
  if (error) return { error: error.message }
  return { ok: true }
}
