'use server'

import { requireAdmin } from '@/lib/admin'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { isBroadcastAudience, isValidBroadcastLink } from '@/lib/broadcast'

export async function audienceCount(audience: string): Promise<number> {
  await requireAdmin()
  if (!isBroadcastAudience(audience)) return 0
  const { data } = await createServiceClient().rpc('admin_audience_count', { p_audience: audience })
  return data ?? 0
}

type Result = { error: string } | { ok: true; count: number }

export async function sendBroadcast(input: {
  title: string
  body: string
  link: string
  audience: string
}): Promise<Result> {
  await requireAdmin()
  const title = input.title.trim()
  const body = input.body.trim()
  const link = input.link.trim()
  if (!title || title.length > 80) return { error: 'Title is required (max 80 characters).' }
  if (!body || body.length > 500) return { error: 'Message is required (max 500 characters).' }
  if (!isBroadcastAudience(input.audience)) return { error: 'Choose an audience.' }
  if (!isValidBroadcastLink(link)) return { error: 'Link must be an internal path or an https URL.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Your session expired.' }

  const { data, error } = await createServiceClient().rpc('send_admin_broadcast', {
    p_broadcast_id: crypto.randomUUID(),
    p_title: title,
    p_body: body,
    p_link: link || null,
    p_audience: input.audience,
    p_admin_id: user.id,
  })
  if (error) return { error: error.message }
  return { ok: true, count: data ?? 0 }
}
