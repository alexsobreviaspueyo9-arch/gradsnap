'use server'

import { createClient } from '@/lib/supabase/server'
import { BINDING_TERMS_VERSION } from '@/lib/booking-terms'

// Record that this photographer acknowledged the current binding-slots terms.
// Own-row update (RLS-guarded); idempotent — it just refreshes version + time.
export async function acceptBindingTerms(): Promise<{ error: string | null }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }

  const { error } = await supabase
    .from('photographer_profiles')
    .update({
      availability_terms_version: BINDING_TERMS_VERSION,
      availability_terms_accepted_at: new Date().toISOString(),
    })
    .eq('user_id', user.id)
  return { error: error ? "Couldn't record your acknowledgement." : null }
}
