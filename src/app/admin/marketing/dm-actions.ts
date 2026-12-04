'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdmin } from '@/lib/admin'
import { createServiceClient } from '@/lib/supabase/service'
import { validateDmText } from '@/lib/marketing/dm'

export type DmResult = { ok: boolean; error?: string }

const campaignSchema = z.object({
  id: z.string().uuid().optional(),
  keyword: z.string().trim().min(1).max(60),
  dm_text: z.string().trim().min(1),
  public_reply_text: z.string().trim().max(900).nullable().optional(),
  daily_cap: z.number().int().min(1).max(1000),
  active: z.boolean(),
})

// Create or update a campaign. The stored DM (and the optional public reply)
// must clear the forbidden-claim guardrails before it can be saved — so an
// active campaign can never hold copy that says "free" or invents numbers.
export async function saveDmCampaign(input: z.infer<typeof campaignSchema>): Promise<DmResult> {
  await requireAdmin()
  const parsed = campaignSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Check the keyword, DM text and daily cap.' }
  const { id, keyword, dm_text, public_reply_text, daily_cap, active } = parsed.data

  const dmCheck = validateDmText(dm_text)
  if (!dmCheck.ok) return { ok: false, error: `DM text rejected: ${dmCheck.reasons.join(', ')}` }
  if (public_reply_text) {
    const prCheck = validateDmText(public_reply_text)
    if (!prCheck.ok) return { ok: false, error: `Public reply rejected: ${prCheck.reasons.join(', ')}` }
  }

  const row = { keyword, dm_text, public_reply_text: public_reply_text || null, daily_cap, active }
  const service = createServiceClient()
  const { error } = id
    ? await service.from('dm_campaigns').update(row).eq('id', id)
    : await service.from('dm_campaigns').insert(row)
  if (error) return { ok: false, error: 'Could not save the campaign.' }
  revalidatePath('/admin/marketing')
  return { ok: true }
}

// Activate/deactivate. Activating re-checks the stored DM text.
export async function setDmCampaignActive(id: string, active: boolean): Promise<DmResult> {
  await requireAdmin()
  const service = createServiceClient()
  if (active) {
    const { data: campaign } = await service.from('dm_campaigns').select('dm_text').eq('id', id).maybeSingle()
    if (!campaign) return { ok: false, error: 'Campaign not found.' }
    const check = validateDmText(campaign.dm_text)
    if (!check.ok) return { ok: false, error: `Cannot activate: ${check.reasons.join(', ')}` }
  }
  const { error } = await service.from('dm_campaigns').update({ active }).eq('id', id)
  if (error) return { ok: false, error: 'Could not update the campaign.' }
  revalidatePath('/admin/marketing')
  return { ok: true }
}

// Kill switch (DB side): pause/resume automation for the connected account.
export async function setDmKillSwitch(paused: boolean): Promise<DmResult> {
  await requireAdmin()
  const service = createServiceClient()
  const { error } = await service.from('ig_account').update({ paused }).neq('ig_user_id', '')
  if (error) return { ok: false, error: 'Could not update the kill switch.' }
  revalidatePath('/admin/marketing')
  return { ok: true }
}
