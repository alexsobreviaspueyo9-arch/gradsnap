import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { getSetupProgress, type SetupProgress } from '@/lib/photographer-setup'
import { todayISODate } from '@/lib/date'

type Client = SupabaseClient<Database>

// Loads everything getSetupProgress needs for one photographer and computes it.
// Reads real data each time, so it never drifts from the stored setup_complete.
export async function loadSetupProgress(
  supabase: Client,
  photographerId: string
): Promise<SetupProgress> {
  const [{ data: pp }, photos, slots, packages] = await Promise.all([
    supabase
      .from('photographer_profiles')
      .select('display_name, avatar_url, city, specialty, bio, base_price, hourly_rate_cents, weekly_availability, payment_link')
      .eq('id', photographerId)
      .single(),
    supabase
      .from('portfolio_photos')
      .select('id', { count: 'exact', head: true })
      .eq('photographer_id', photographerId),
    supabase
      .from('availability_slots')
      .select('id', { count: 'exact', head: true })
      .eq('photographer_id', photographerId)
      .eq('is_booked', false)
      .gte('date', todayISODate()),
    supabase
      .from('photographer_packages')
      .select('id', { count: 'exact', head: true })
      .eq('photographer_id', photographerId),
  ])

  const weekly = pp?.weekly_availability
  const hasWeeklyAvailability = Array.isArray(weekly) ? weekly.length > 0 : !!weekly

  return getSetupProgress(
    {
      displayName: pp?.display_name ?? null,
      avatarUrl: pp?.avatar_url ?? null,
      city: pp?.city ?? null,
      specialty: pp?.specialty ?? null,
      bio: pp?.bio ?? null,
      openSlotCount: slots.count ?? 0,
      hasWeeklyAvailability,
      basePrice: pp?.base_price ?? null,
      packageCount: packages.count ?? 0,
      hourlyRateCents: pp?.hourly_rate_cents ?? null,
      photoCount: photos.count ?? 0,
      hasPayoutAccount: !!pp?.payment_link,
    },
    process.env.PAYMENTS_ENABLED === 'true'
  )
}
