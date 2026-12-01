'use server'

import { createClient } from '@/lib/supabase/server'

export async function updateClientName(fullName: string): Promise<{ error: string } | { ok: true }> {
  const name = fullName.trim()
  if (name.length < 1 || name.length > 80) return { error: 'Please enter your name.' }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }
  const { error } = await supabase.from('profiles').update({ full_name: name }).eq('id', user.id)
  if (error) return { error: error.message }
  return { ok: true }
}
