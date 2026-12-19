import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AccountProfileForm } from '@/components/photographer/account-profile-form'
import { PortfolioManager } from '@/components/photographer/PortfolioManager'

export const metadata: Metadata = { title: 'Profile — GradSnap' }
const MAX_SAMPLE_PHOTOS = 12

export default async function PhotographerProfilePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: pp } = await supabase
    .from('photographer_profiles')
    .select('id, display_name, avatar_url, instagram_url, tiktok_url, website_url, hourly_rate_cents, city, specialty, specialty_other, bio')
    .eq('user_id', user.id)
    .single()
  if (!pp) redirect('/')

  const [{ data: profile }, { data: photos }] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user.id).single(),
    supabase
      .from('portfolio_photos')
      .select('*')
      .eq('photographer_id', pp.id)
      .order('sort_order', { ascending: true }),
  ])

  return (
    <>
      <AccountProfileForm
        userId={user.id}
        email={user.email ?? ''}
        fullName={profile?.full_name ?? ''}
        displayName={pp.display_name ?? ''}
        avatarUrl={pp.avatar_url}
        instagramUrl={pp.instagram_url}
        tiktokUrl={pp.tiktok_url}
        websiteUrl={pp.website_url}
        hourlyRateCents={pp.hourly_rate_cents ?? null}
        city={pp.city}
        specialty={pp.specialty}
        specialtyOther={pp.specialty_other}
        bio={pp.bio}
      />
      <section className="mt-8 border-t border-border pt-6">
        <h2 className="mb-1 text-lg font-bold tracking-[-0.02em]">Portfolio</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          3 to {MAX_SAMPLE_PHOTOS} photos from past sessions. Clients see these on your profile.
        </p>
        <PortfolioManager
          photographerId={pp.id}
          initialPhotos={photos ?? []}
          maxPhotos={MAX_SAMPLE_PHOTOS}
        />
      </section>
    </>
  )
}
