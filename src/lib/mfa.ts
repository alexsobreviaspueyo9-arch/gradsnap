import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Redirect to /mfa when the signed-in user has two-factor enabled but hasn't
// cleared the second factor this session. Fails open on a transient AAL error
// so a Supabase hiccup never locks anyone out. Call it at the top of each
// protected layout (the /mfa page itself lives outside them, so no loop).
export async function enforceMfa(): Promise<void> {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error || !data) return
  if (data.currentLevel !== 'aal2' && data.nextLevel === 'aal2') redirect('/mfa')
}
