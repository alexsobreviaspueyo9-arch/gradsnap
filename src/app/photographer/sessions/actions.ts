'use server'

import { randomUUID } from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { sendEmail } from '@/lib/resend'
import { SITE_URL } from '@/lib/site'

const OPEN_STATES = ['awaiting_photos', 'issue_reported']

type UploadTicket = { path: string; token: string }

type OwnedCtx =
  | { ok: false; error: string }
  | {
      ok: true
      supabase: Awaited<ReturnType<typeof createClient>>
      photographerId: string
      delivery: { id: string; status: string }
    }

// Verify the signed-in user owns this booking's session and the delivery is open.
async function ownedOpenDelivery(bookingId: string): Promise<OwnedCtx> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Not signed in' }

  const { data: booking } = await supabase.from('bookings').select('slot_id').eq('id', bookingId).single()
  if (!booking) return { ok: false, error: 'Session not found' }
  const { data: slot } = await supabase
    .from('availability_slots')
    .select('photographer_id')
    .eq('id', booking.slot_id)
    .single()
  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('id')
    .eq('user_id', user.id)
    .single()
  if (!slot || !pp || slot.photographer_id !== pp.id) return { ok: false, error: 'Not your session' }

  const { data: delivery } = await supabase
    .from('deliveries')
    .select('id, status')
    .eq('booking_id', bookingId)
    .single()
  if (!delivery) return { ok: false, error: 'No delivery for this session' }
  return { ok: true, supabase, photographerId: pp.id, delivery }
}

// Signed upload URLs for N files, written under {photographerId}/{bookingId}/.
export async function createDeliveryUploads(
  bookingId: string,
  exts: string[],
): Promise<{ error: string } | { deliveryId: string; uploads: UploadTicket[] }> {
  const ctx = await ownedOpenDelivery(bookingId)
  if (!ctx.ok) return { error: ctx.error }
  if (!OPEN_STATES.includes(ctx.delivery.status)) return { error: 'This delivery is not open for upload.' }

  const uploads: UploadTicket[] = []
  for (const ext of exts) {
    const safeExt = /^(jpg|jpeg|png|webp)$/i.test(ext) ? ext.toLowerCase() : 'jpg'
    const path = `${ctx.photographerId}/${bookingId}/${randomUUID()}.${safeExt}`
    const { data, error } = await ctx.supabase.storage.from('deliveries').createSignedUploadUrl(path)
    if (error || !data?.token) return { error: 'Could not start the upload. Please try again.' }
    uploads.push({ path, token: data.token })
  }
  return { deliveryId: ctx.delivery.id, uploads }
}

export async function submitDelivery(bookingId: string): Promise<{ error: string } | { ok: true }> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('submit_delivery', { p_booking_id: bookingId })
  if (error) return { error: error.message }
  // Best-effort "photos ready" email; the in-app notification is created by the RPC.
  try {
    await sendDeliveryReadyEmail(bookingId)
  } catch (e) {
    console.error('delivery-ready email failed:', e)
  }
  return { ok: true }
}

async function sendDeliveryReadyEmail(bookingId: string): Promise<void> {
  const service = createServiceClient()
  const { data: booking } = await service
    .from('bookings')
    .select('client_id, slot_id')
    .eq('id', bookingId)
    .single()
  if (!booking) return
  const { data: slot } = await service
    .from('availability_slots')
    .select('photographer_id')
    .eq('id', booking.slot_id)
    .single()
  const { data: pp } = slot
    ? await service.from('photographer_profiles').select('display_name').eq('id', slot.photographer_id).single()
    : { data: null }
  const { data: delivery } = await service.from('deliveries').select('id').eq('booking_id', bookingId).single()

  const { data: account } = await service.auth.admin.getUserById(booking.client_id)
  const email = account?.user?.email
  if (!email || !delivery) return

  const photographer = pp?.display_name || 'your photographer'
  const reviewUrl = `${SITE_URL}/account/sessions/${delivery.id}`
  await sendEmail({
    to: email,
    subject: 'Your photos are ready',
    html: `<p>Your photos from ${photographer} are ready.</p><p>You have 48 hours to review them. <a href="${reviewUrl}">Open your session</a>.</p>`,
    text: `Your photos from ${photographer} are ready. You have 48 hours to review them: ${reviewUrl}`,
  })
}
