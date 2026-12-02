import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { sendEmail } from '@/lib/resend'
import { withPrefDefaults } from '@/lib/notification-prefs'
import { SITE_URL } from '@/lib/site'

type Service = SupabaseClient<Database>
const firstName = (n: string | null | undefined) => (n?.trim().split(/\s+/)[0] ?? '') || 'your client'

// Creates the in-app reminders (idempotent SQL) then emails the ones not yet
// emailed, honoring notification_prefs.email_reminders. Returns emails sent.
export async function runDeliverReminders(service: Service): Promise<number> {
  await service.rpc('send_delivery_reminders')

  const { data: pending } = await service
    .from('delivery_reminders')
    .select('booking_id, stage')
    .is('emailed_at', null)
    .limit(200)

  let emailed = 0
  for (const r of pending ?? []) {
    const { data: booking } = await service
      .from('bookings')
      .select('client_id, slot_id')
      .eq('id', r.booking_id)
      .single()
    if (!booking) continue
    const { data: slot } = await service
      .from('availability_slots')
      .select('photographer_id')
      .eq('id', booking.slot_id)
      .single()
    const { data: pp } = slot
      ? await service.from('photographer_profiles').select('user_id').eq('id', slot.photographer_id).single()
      : { data: null }

    // Mark emailed first so a retry never double-sends.
    await service
      .from('delivery_reminders')
      .update({ emailed_at: new Date().toISOString() })
      .eq('booking_id', r.booking_id)
      .eq('stage', r.stage)

    if (!pp?.user_id) continue
    const [{ data: account }, { data: prefRow }, { data: client }] = await Promise.all([
      service.from('profiles').select('email').eq('id', pp.user_id).single(),
      service.from('notification_prefs').select('*').eq('user_id', pp.user_id).maybeSingle(),
      service.from('profiles').select('full_name').eq('id', booking.client_id).single(),
    ])
    if (!account?.email || !withPrefDefaults(prefRow).email_reminders) continue

    const name = firstName(client?.full_name)
    const link = `${SITE_URL}/photographer/sessions/${r.booking_id}`
    await sendEmail({
      to: account.email,
      subject: `Time to send ${name}'s photos`,
      html:
        `<p>Your session with ${name} is finished. Upload the photos now so they can be reviewed and your payout released.</p>` +
        `<p><a href="${link}" style="background:#E5751F;color:#1A060D;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Send photos</a></p>`,
      text: `Upload ${name}'s photos: ${link}`,
    }).catch(() => {})
    emailed += 1
  }
  return emailed
}
