import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AccountProfileForm } from '@/components/photographer/account-profile-form'

export const metadata: Metadata = { title: 'Profile — GradSnap' }

export default async function PhotographerProfilePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('id, display_name, avatar_url, instagram_url, tiktok_url, website_url')
    .eq('user_id', user.id)
    .single()
  if (!pp) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single()

  return (
    <AccountProfileForm
      userId={user.id}
      email={user.email ?? ''}
      fullName={profile?.full_name ?? ''}
      displayName={pp.display_name ?? ''}
      avatarUrl={pp.avatar_url}
      instagramUrl={pp.instagram_url}
      tiktokUrl={pp.tiktok_url}
      websiteUrl={pp.website_url}
    />
  )
}
