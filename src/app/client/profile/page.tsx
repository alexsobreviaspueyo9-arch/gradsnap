import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ClientProfileForm } from '@/components/client/client-profile-form'

export const metadata: Metadata = { title: 'Profile — GradSnap' }

export default async function ClientProfilePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single()

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-4xl font-bold tracking-[-0.05em]">Profile</h1>
      <ClientProfileForm fullName={profile?.full_name ?? ''} email={user.email ?? ''} />
    </div>
  )
}
