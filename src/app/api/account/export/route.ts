import { zipSync, strToU8 } from 'fflate'
import { createClient } from '@/lib/supabase/server'

// GET /api/account/export — a ZIP of the signed-in user's own data. Every query
// runs with their session, so RLS already limits rows to theirs; the explicit
// filters keep it exact. Built on the fly (small data), no bucket/email needed.
export async function GET(): Promise<Response> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return new Response('Not signed in', { status: 401 })

  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()
  const photographerId = pp?.id ?? null

  // [filename, query] — each resolved independently so one empty table or a
  // missing column never sinks the whole export.
  const parts: Record<string, unknown> = {
    account: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
      last_sign_in_at: user.last_sign_in_at,
    },
    profile: (await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()).data,
    notification_prefs: (
      await supabase.from('notification_prefs').select('*').eq('user_id', user.id).maybeSingle()
    ).data,
    notifications: (
      await supabase.from('notifications').select('*').eq('user_id', user.id)
    ).data,
    bookings_as_client: (await supabase.from('bookings').select('*').eq('client_id', user.id)).data,
    messages_sent: (
      await supabase.from('booking_messages').select('*').eq('sender_id', user.id)
    ).data,
  }

  if (photographerId) {
    parts.photographer_profile = pp
    parts.photographer_settings = (
      await supabase
        .from('photographer_settings')
        .select('*')
        .eq('photographer_id', photographerId)
        .maybeSingle()
    ).data
    parts.availability_slots = (
      await supabase.from('availability_slots').select('*').eq('photographer_id', photographerId)
    ).data
    parts.portfolio_photos = (
      await supabase.from('portfolio_photos').select('*').eq('photographer_id', photographerId)
    ).data
  }

  const files: Record<string, Uint8Array> = {
    'README.txt': strToU8(
      `GradSnap data export for ${user.email}\nGenerated ${new Date().toISOString()}\n\n` +
        `Each .json file holds the records we store for your account.\n`
    ),
  }
  for (const [name, value] of Object.entries(parts)) {
    files[`${name}.json`] = strToU8(JSON.stringify(value ?? null, null, 2))
  }

  const zipped = zipSync(files, { level: 6 })
  const stamp = new Date().toISOString().slice(0, 10)
  return new Response(new Uint8Array(zipped), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="gradsnap-data-${stamp}.zip"`,
      'Cache-Control': 'no-store',
    },
  })
}
