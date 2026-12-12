import type { LeadSignals } from '@/lib/recruiting/scoring'
import type { AdminOverride, RankWeights } from '@/lib/ranking/score'
import type { CancellationBreakdown } from '@/lib/cancellation/engine'

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof WEEKDAYS)[number]

export type SocialLink = { label: string; url: string }
export type BookingSource = 'marketplace' | 'photographer_link'
export type BookingEmailKind =
  | 'client_booked'
  | 'photographer_booked'
  | 'client_confirmed'
  | 'reminder_48h'
  | 'reminder_day'
  | 'reminder_7d'
  | 'reminder_72h'
  | 'reminder_24h'
  | 'reconfirm_14d'
  | 'reconfirm_admin'
export type MarketingAudience = 'seniors' | 'sororities' | 'parents' | 'orgs'
export type MarketingChannel = 'instagram' | 'tiktok' | 'email'
export type MarketingFormat = 'reel' | 'carousel' | 'story' | 'post' | 'email'
export type MarketingStatus = 'draft' | 'approved' | 'rejected' | 'posted'
// One rendered slide: a big headline and an optional smaller line beneath it.
export type MarketingSlide = { headline: string; sub: string }
export const MARKETING_AUDIENCES: readonly MarketingAudience[] = ['seniors', 'sororities', 'parents', 'orgs']

// Markets (the primary marketing taxonomy; see lib/marketing/markets.ts for
// labels and the market <-> legacy-audience mapping).
export type MarketId = 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7'
export const MARKET_IDS: readonly MarketId[] = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7']
export type MarketStatus = 'draft' | 'approved'

export type ReviewRemovalReason = 'personal_data' | 'abuse'
export type WeeklyAvailability = Partial<Record<Weekday, { start: string; end: string }>>

export const PHOTOGRAPHER_SPECIALTIES = [
  'Natural light',
  'Editorial',
  'Drone',
  'Studio',
  'Documentary',
] as const

export const PAYMENT_METHODS = ['stripe', 'cash'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

// Superseded by payment_method + requires_deposit (2026-10); the column stays
// in the DB for old rows but the app no longer reads or writes it.
type DepositPolicy = 'deposit_50' | 'cash_on_session'

export const SIGNUP_SOURCES = ['instagram', 'email', 'web', 'referido'] as const
export type SignupSrc = (typeof SIGNUP_SOURCES)[number]

export const LEAD_PRIORIDADES = ['A', 'B', 'C'] as const
export type LeadPrioridad = (typeof LEAD_PRIORIDADES)[number]

export const LEAD_ESTADOS = [
  'encontrado',
  'contactado',
  'respondio',
  'cuenta_creada',
  'perfil_completo',
  'no_contactar',
] as const
export type LeadEstado = (typeof LEAD_ESTADOS)[number]

// How a lead was found (section 1 discovery). A lead can carry several.
export const LEAD_SOURCES = ['web_search', 'csv', 'manual'] as const
export type LeadSource = (typeof LEAD_SOURCES)[number]

// Who is joining the public launch waitlist (/waitlist).
export const WAITLIST_ROLES = ['student', 'parent', 'photographer', 'other'] as const
export type WaitlistRole = (typeof WAITLIST_ROLES)[number]

// Outreach drafts (section 3 messages).
export const MESSAGE_CHANNELS = ['email', 'instagram'] as const
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number]
export const MESSAGE_VARIANTS = ['A', 'B'] as const
export type MessageVariant = (typeof MESSAGE_VARIANTS)[number]
export const MESSAGE_STATUSES = ['draft', 'approved', 'sent', 'rejected'] as const
export type MessageStatus = (typeof MESSAGE_STATUSES)[number]
export type LeadMessage = Database['public']['Tables']['lead_messages']['Row']

// Recruiting task list (section 4 funnel).
export const RECRUITING_TASK_KINDS = ['stuck', 'zero_bookings'] as const
export type RecruitingTaskKind = (typeof RECRUITING_TASK_KINDS)[number]
export type RecruitingTask = Database['public']['Tables']['recruiting_tasks']['Row']

// Stored weekly report body (section 5 metrics). Kept loose on purpose: it is a
// snapshot of computed metrics plus short text summaries.
export type RecruitingReportBody = {
  bestSources: { label: string; accounts: number; total: number }[]
  bestVariant: string | null
  topObjections: { tag: string; count: number }[]
  contacted: number
  accounts: number
  nextUp: { id: string; nombre: string; score: number | null }[]
}

export type PhotographerProfileStatus = 'draft' | 'claimed'

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          role: 'photographer' | 'client'
          full_name: string | null
          email: string | null
          signup_src: SignupSrc | null
          created_at: string
        }
        Insert: {
          id: string
          role: 'photographer' | 'client'
          full_name?: string | null
          email?: string | null
          signup_src?: SignupSrc | null
          created_at?: string
        }
        Update: {
          id?: string
          role?: 'photographer' | 'client'
          full_name?: string | null
          email?: string | null
          signup_src?: SignupSrc | null
          created_at?: string
        }
        Relationships: []
      }
      photographer_profiles: {
        Row: {
          id: string
          user_id: string | null
          display_name: string | null
          bio: string | null
          city: string | null
          base_price: number | null
          price_max: number | null
          hourly_rate_cents?: number | null
          session_duration_minutes: number | null
          specialty: string | null
          specialty_other: string | null
          instagram_url: string | null
          tiktok_url: string | null
          website_url: string | null
          avatar_url: string | null
          listed?: boolean
          setup_complete?: boolean
          social_links: SocialLink[]
          weekly_availability: WeeklyAvailability
          payment_link: string | null
          payment_terms: string | null
          deposit_policy: DepositPolicy | null
          payment_method: PaymentMethod | null
          requires_deposit: boolean | null
          has_signed_contract: boolean
          contract_signed_at: string | null
          terms_version: string | null
          terms_accepted_at: string | null
          ref_code: string
          photo_spots: string[]
          admin_override: AdminOverride
          availability_terms_version: string | null
          availability_terms_accepted_at: string | null
          status: PhotographerProfileStatus
          invite_token: string | null
          invite_expires_at: string | null
          lead_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          display_name?: string | null
          bio?: string | null
          city?: string | null
          base_price?: number | null
          price_max?: number | null
          hourly_rate_cents?: number | null
          session_duration_minutes?: number | null
          specialty?: string | null
          specialty_other?: string | null
          instagram_url?: string | null
          tiktok_url?: string | null
          website_url?: string | null
          avatar_url?: string | null
          listed?: boolean
          social_links?: SocialLink[]
          weekly_availability?: WeeklyAvailability
          payment_link?: string | null
          payment_terms?: string | null
          deposit_policy?: DepositPolicy | null
          payment_method?: PaymentMethod | null
          requires_deposit?: boolean | null
          has_signed_contract?: boolean
          contract_signed_at?: string | null
          admin_override?: AdminOverride
          availability_terms_version?: string | null
          availability_terms_accepted_at?: string | null
          status?: PhotographerProfileStatus
          invite_token?: string | null
          invite_expires_at?: string | null
          lead_id?: string | null
          created_at?: string
        }
        Update: {
          photo_spots?: string[]
          id?: string
          user_id?: string | null
          display_name?: string | null
          bio?: string | null
          city?: string | null
          base_price?: number | null
          price_max?: number | null
          hourly_rate_cents?: number | null
          session_duration_minutes?: number | null
          specialty?: string | null
          specialty_other?: string | null
          instagram_url?: string | null
          tiktok_url?: string | null
          website_url?: string | null
          avatar_url?: string | null
          listed?: boolean
          social_links?: SocialLink[]
          weekly_availability?: WeeklyAvailability
          payment_link?: string | null
          payment_terms?: string | null
          deposit_policy?: DepositPolicy | null
          payment_method?: PaymentMethod | null
          requires_deposit?: boolean | null
          has_signed_contract?: boolean
          contract_signed_at?: string | null
          admin_override?: AdminOverride
          availability_terms_version?: string | null
          availability_terms_accepted_at?: string | null
          status?: PhotographerProfileStatus
          invite_token?: string | null
          invite_expires_at?: string | null
          lead_id?: string | null
          created_at?: string
        }
        Relationships: []
      }
      portfolio_photos: {
        Row: {
          id: string
          photographer_id: string
          image_url: string
          caption: string | null
          sort_order: number
        }
        Insert: {
          id?: string
          photographer_id: string
          image_url: string
          caption?: string | null
          sort_order?: number
        }
        Update: {
          id?: string
          photographer_id?: string
          image_url?: string
          caption?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      availability_slots: {
        Row: {
          id: string
          photographer_id: string
          date: string
          start_time: string
          end_time: string
          is_booked: boolean
          // Added 2026-11-29 (calendar). Optional so legacy queries / public-slot
          // projections that don't select them still satisfy the row type.
          starts_at?: string | null
          ends_at?: string | null
          rrule?: string | null
          exdates?: string[]
          place_id?: string | null
          place_name?: string | null
          place_address?: string | null
          lat?: number | null
          lng?: number | null
          held_by?: string | null
          held_until?: string | null
        }
        Insert: {
          id?: string
          photographer_id: string
          date: string
          start_time: string
          end_time: string
          is_booked?: boolean
          starts_at?: string | null
          ends_at?: string | null
          rrule?: string | null
          exdates?: string[]
          place_id?: string | null
          place_name?: string | null
          place_address?: string | null
          lat?: number | null
          lng?: number | null
        }
        Update: {
          id?: string
          photographer_id?: string
          date?: string
          start_time?: string
          end_time?: string
          is_booked?: boolean
          starts_at?: string | null
          ends_at?: string | null
          rrule?: string | null
          exdates?: string[]
          place_id?: string | null
          place_name?: string | null
          place_address?: string | null
          lat?: number | null
          lng?: number | null
          held_by?: string | null
          held_until?: string | null
        }
        Relationships: []
      }
      processed_stripe_events: {
        Row: { event_id: string; created_at: string }
        Insert: { event_id: string; created_at?: string }
        Update: { event_id?: string; created_at?: string }
        Relationships: []
      }
      admin_broadcasts: {
        Row: {
          id: string
          title: string
          body: string
          link: string | null
          audience: 'photographers' | 'clients' | 'everyone'
          recipient_count: number
          created_by: string | null
          created_at: string
        }
        Insert: {
          id: string
          title: string
          body: string
          link?: string | null
          audience: 'photographers' | 'clients' | 'everyone'
          recipient_count?: number
          created_by?: string | null
          created_at?: string
        }
        Update: { [_ in never]: never }
        Relationships: []
      }
      delivery_reminders: {
        Row: { booking_id: string; stage: 'first' | 'followup'; emailed_at: string | null; created_at: string }
        Insert: { booking_id: string; stage: 'first' | 'followup'; emailed_at?: string | null; created_at?: string }
        Update: { emailed_at?: string | null }
        Relationships: []
      }
      notification_prefs: {
        Row: {
          user_id: string
          email_new_booking: boolean
          email_new_message: boolean
          email_reminders: boolean
          email_announcements: boolean
          updated_at: string
        }
        Insert: {
          user_id: string
          email_new_booking?: boolean
          email_new_message?: boolean
          email_reminders?: boolean
          email_announcements?: boolean
          updated_at?: string
        }
        Update: {
          email_new_booking?: boolean
          email_new_message?: boolean
          email_reminders?: boolean
          email_announcements?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      photographer_settings: {
        Row: {
          photographer_id: string
          resume_on: string | null
          min_notice_hours: number
          booking_window_days: number
          buffer_minutes: number
          max_sessions_per_day: number | null
          search_indexing: boolean
          show_last_name: boolean
          analytics_opt_out: boolean
          updated_at: string
        }
        Insert: {
          photographer_id: string
          resume_on?: string | null
          min_notice_hours?: number
          booking_window_days?: number
          buffer_minutes?: number
          max_sessions_per_day?: number | null
          search_indexing?: boolean
          show_last_name?: boolean
          analytics_opt_out?: boolean
          updated_at?: string
        }
        Update: {
          resume_on?: string | null
          min_notice_hours?: number
          booking_window_days?: number
          buffer_minutes?: number
          max_sessions_per_day?: number | null
          search_indexing?: boolean
          show_last_name?: boolean
          analytics_opt_out?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          type: string
          title: string
          body: string
          link: string | null
          action_label: string | null
          action_url: string | null
          source: 'system' | 'admin'
          created_by: string | null
          created_at: string
          read_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          type: string
          title: string
          body: string
          link?: string | null
          action_label?: string | null
          action_url?: string | null
          source?: 'system' | 'admin'
          created_by?: string | null
          created_at?: string
          read_at?: string | null
        }
        Update: {
          read_at?: string | null
        }
        Relationships: []
      }
      deliveries: {
        Row: {
          id: string
          booking_id: string
          status: 'awaiting_photos' | 'submitted' | 'approved' | 'issue_reported'
          submitted_at: string | null
          review_deadline: string | null
          approved_at: string | null
          approved_by: 'client' | 'auto' | null
          issue_note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          booking_id: string
          status?: 'awaiting_photos' | 'submitted' | 'approved' | 'issue_reported'
          submitted_at?: string | null
          review_deadline?: string | null
          approved_at?: string | null
          approved_by?: 'client' | 'auto' | null
          issue_note?: string | null
          created_at?: string
        }
        Update: {
          status?: 'awaiting_photos' | 'submitted' | 'approved' | 'issue_reported'
          submitted_at?: string | null
          review_deadline?: string | null
          approved_at?: string | null
          approved_by?: 'client' | 'auto' | null
          issue_note?: string | null
        }
        Relationships: []
      }
      delivery_files: {
        Row: {
          id: string
          delivery_id: string
          storage_path: string
          filename: string
          size_bytes: number | null
          created_at: string
        }
        Insert: {
          id?: string
          delivery_id: string
          storage_path: string
          filename: string
          size_bytes?: number | null
          created_at?: string
        }
        Update: {
          filename?: string
        }
        Relationships: []
      }
      payout_ledger: {
        Row: {
          id: string
          booking_id: string
          photographer_id: string
          gross_cents: number
          client_fee_cents: number | null
          platform_fee_cents: number | null
          net_cents: number | null
          status: 'pending' | 'eligible' | 'paid' | 'failed' | 'void'
          eligible_at: string | null
          paid_at: string | null
          stripe_transfer_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          booking_id: string
          photographer_id: string
          gross_cents?: number
          client_fee_cents?: number | null
          platform_fee_cents?: number | null
          net_cents?: number | null
          status?: 'pending' | 'eligible' | 'paid' | 'failed' | 'void'
          eligible_at?: string | null
          paid_at?: string | null
          stripe_transfer_id?: string | null
          created_at?: string
        }
        Update: {
          gross_cents?: number
          client_fee_cents?: number | null
          platform_fee_cents?: number | null
          net_cents?: number | null
          status?: 'pending' | 'eligible' | 'paid' | 'failed' | 'void'
          eligible_at?: string | null
          paid_at?: string | null
          stripe_transfer_id?: string | null
        }
        Relationships: []
      }
      bookings: {
        Row: {
          id: string
          slot_id: string
          client_id: string
          status: 'pending' | 'confirmed' | 'cancelled' | 'completed'
          created_at: string
          deposit_amount: number | null
          deposit_paid_at: string | null
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          balance_amount: number | null
          balance_paid_at: string | null
          balance_checkout_session_id: string | null
          balance_payment_intent_id: string | null
          deposit_refunded_at: string | null
          deposit_refund_id: string | null
          payment_status: 'pending' | 'paid'
          source: BookingSource
          client_booked_notified_at: string | null
          photographer_booked_notified_at: string | null
          client_confirmed_notified_at: string | null
          package_id: string | null
          package_name: string | null
          package_price: number | null
          responded_at: string | null
          delivered_at: string | null
          reminder_48h_sent_at: string | null
          reminder_day_sent_at: string | null
          expired_at: string | null
          cancelled_by: 'client' | 'photographer' | 'no_show' | null
          cancelled_at: string | null
          cancelled_late: boolean
          cancellation_breakdown: CancellationBreakdown | null
          reconfirm_token: string | null
          reconfirm_sent_at: string | null
          reconfirmed_at: string | null
          reconfirm_admin_notified_at: string | null
          occurrence_start?: string | null
        }
        Insert: {
          id?: string
          slot_id: string
          occurrence_start?: string | null
          client_id: string
          status?: 'pending' | 'confirmed' | 'cancelled' | 'completed'
          created_at?: string
          deposit_amount?: number | null
          deposit_paid_at?: string | null
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          balance_amount?: number | null
          balance_paid_at?: string | null
          balance_checkout_session_id?: string | null
          balance_payment_intent_id?: string | null
          deposit_refunded_at?: string | null
          deposit_refund_id?: string | null
          payment_status?: 'pending' | 'paid'
          cancelled_by?: 'client' | 'photographer' | 'no_show' | null
          cancelled_at?: string | null
          cancelled_late?: boolean
          cancellation_breakdown?: CancellationBreakdown | null
        }
        Update: {
          id?: string
          slot_id?: string
          client_id?: string
          status?: 'pending' | 'confirmed' | 'cancelled' | 'completed'
          created_at?: string
          deposit_amount?: number | null
          deposit_paid_at?: string | null
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          balance_amount?: number | null
          balance_paid_at?: string | null
          balance_checkout_session_id?: string | null
          balance_payment_intent_id?: string | null
          deposit_refunded_at?: string | null
          deposit_refund_id?: string | null
          payment_status?: 'pending' | 'paid'
          delivered_at?: string | null
          cancelled_by?: 'client' | 'photographer' | 'no_show' | null
          cancelled_at?: string | null
          cancelled_late?: boolean
          cancellation_breakdown?: CancellationBreakdown | null
          reconfirm_token?: string | null
          reconfirm_sent_at?: string | null
          reconfirmed_at?: string | null
          reconfirm_admin_notified_at?: string | null
        }
        Relationships: []
      }
      marketing_formulas: {
        Row: {
          id: string
          name: string
          hook_type: string
          beats: string[]
          duration_s: number | null
          text_style: string | null
          cta: string | null
          audiences: string[]
          source_note: string | null
          active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          hook_type: string
          beats?: string[]
          duration_s?: number | null
          text_style?: string | null
          cta?: string | null
          audiences?: string[]
          source_note?: string | null
          active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          hook_type?: string
          beats?: string[]
          duration_s?: number | null
          text_style?: string | null
          cta?: string | null
          audiences?: string[]
          source_note?: string | null
          active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      marketing_posts: {
        Row: {
          id: string
          audience: MarketingAudience
          market: MarketId
          channel: MarketingChannel
          format: MarketingFormat
          formula_id: string | null
          week: number
          scheduled_for: string | null
          caption: string | null
          hashtags: string[]
          script: string | null
          shot_list: string | null
          target_note: string | null
          asset_note: string | null
          tool: string | null
          ai_generated: boolean
          consent_confirmed: boolean
          utm_url: string | null
          status: MarketingStatus
          flagged: string | null
          posted_url: string | null
          slides: MarketingSlide[] | null
          published_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          audience: MarketingAudience
          market?: MarketId
          channel: MarketingChannel
          format: MarketingFormat
          formula_id?: string | null
          week: number
          scheduled_for?: string | null
          caption?: string | null
          hashtags?: string[]
          script?: string | null
          shot_list?: string | null
          target_note?: string | null
          asset_note?: string | null
          tool?: string | null
          ai_generated?: boolean
          consent_confirmed?: boolean
          utm_url?: string | null
          status?: MarketingStatus
          flagged?: string | null
          posted_url?: string | null
          slides?: MarketingSlide[] | null
          published_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          audience?: MarketingAudience
          market?: MarketId
          channel?: MarketingChannel
          format?: MarketingFormat
          formula_id?: string | null
          week?: number
          scheduled_for?: string | null
          caption?: string | null
          hashtags?: string[]
          script?: string | null
          shot_list?: string | null
          target_note?: string | null
          asset_note?: string | null
          tool?: string | null
          ai_generated?: boolean
          consent_confirmed?: boolean
          utm_url?: string | null
          status?: MarketingStatus
          flagged?: string | null
          posted_url?: string | null
          slides?: MarketingSlide[] | null
          published_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      marketing_markets: {
        Row: {
          id: MarketId
          status: MarketStatus
          approved_at: string | null
          updated_at: string
        }
        Insert: {
          id: MarketId
          status?: MarketStatus
          approved_at?: string | null
          updated_at?: string
        }
        Update: {
          id?: MarketId
          status?: MarketStatus
          approved_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      dm_campaigns: {
        Row: {
          id: string
          keyword: string
          dm_text: string
          public_reply_text: string | null
          active: boolean
          daily_cap: number
          created_at: string
        }
        Insert: {
          id?: string
          keyword: string
          dm_text: string
          public_reply_text?: string | null
          active?: boolean
          daily_cap?: number
          created_at?: string
        }
        Update: {
          id?: string
          keyword?: string
          dm_text?: string
          public_reply_text?: string | null
          active?: boolean
          daily_cap?: number
          created_at?: string
        }
        Relationships: []
      }
      dm_log: {
        Row: {
          id: string
          comment_id: string
          campaign_id: string | null
          ig_user_id: string | null
          status: 'sent' | 'skipped' | 'failed' | 'capped'
          error: string | null
          created_at: string
        }
        Insert: {
          id?: string
          comment_id: string
          campaign_id?: string | null
          ig_user_id?: string | null
          status: 'sent' | 'skipped' | 'failed' | 'capped'
          error?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          comment_id?: string
          campaign_id?: string | null
          ig_user_id?: string | null
          status?: 'sent' | 'skipped' | 'failed' | 'capped'
          error?: string | null
          created_at?: string
        }
        Relationships: []
      }
      ig_account: {
        Row: {
          ig_user_id: string
          username: string | null
          access_token_encrypted: string
          expires_at: string | null
          paused: boolean
          created_at: string
        }
        Insert: {
          ig_user_id: string
          username?: string | null
          access_token_encrypted: string
          expires_at?: string | null
          paused?: boolean
          created_at?: string
        }
        Update: {
          ig_user_id?: string
          username?: string | null
          access_token_encrypted?: string
          expires_at?: string | null
          paused?: boolean
          created_at?: string
        }
        Relationships: []
      }
      waitlist_signups: {
        Row: {
          id: string
          email: string
          graduation_date: string | null
          role: WaitlistRole
          market: string | null
          utm_source: string | null
          utm_medium: string | null
          utm_campaign: string | null
          unsubscribe_token: string
          unsubscribed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          email: string
          graduation_date?: string | null
          role: WaitlistRole
          market?: string | null
          utm_source?: string | null
          utm_medium?: string | null
          utm_campaign?: string | null
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          graduation_date?: string | null
          role?: WaitlistRole
          market?: string | null
          utm_source?: string | null
          utm_medium?: string | null
          utm_campaign?: string | null
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          id: string
          nombre: string
          instagram_handle: string | null
          website: string | null
          contact_email: string | null
          zona: string | null
          fuente: string | null
          prioridad: LeadPrioridad | null
          motivo_encaje: string | null
          estado: LeadEstado
          borrador_mensaje: string | null
          notas: string | null
          phone: string | null
          sources: LeadSource[]
          referred_by: string | null
          signals: LeadSignals
          score: number | null
          score_reason: string | null
          score_version: number | null
          skip: boolean
          created_at: string
          contacted_at: string | null
          closed_at: string | null
        }
        Insert: {
          id?: string
          nombre: string
          instagram_handle?: string | null
          website?: string | null
          contact_email?: string | null
          zona?: string | null
          fuente?: string | null
          prioridad?: LeadPrioridad | null
          motivo_encaje?: string | null
          estado?: LeadEstado
          borrador_mensaje?: string | null
          notas?: string | null
          phone?: string | null
          sources?: LeadSource[]
          referred_by?: string | null
          signals?: LeadSignals
          score?: number | null
          score_reason?: string | null
          score_version?: number | null
          skip?: boolean
          created_at?: string
          contacted_at?: string | null
          closed_at?: string | null
        }
        Update: {
          id?: string
          nombre?: string
          instagram_handle?: string | null
          website?: string | null
          contact_email?: string | null
          zona?: string | null
          fuente?: string | null
          prioridad?: LeadPrioridad | null
          motivo_encaje?: string | null
          estado?: LeadEstado
          borrador_mensaje?: string | null
          notas?: string | null
          phone?: string | null
          sources?: LeadSource[]
          referred_by?: string | null
          signals?: LeadSignals
          score?: number | null
          score_reason?: string | null
          score_version?: number | null
          skip?: boolean
          created_at?: string
          contacted_at?: string | null
          closed_at?: string | null
        }
        Relationships: []
      }
      lead_messages: {
        Row: {
          id: string
          lead_id: string
          channel: MessageChannel
          variant: MessageVariant
          body: string
          status: MessageStatus
          follow_up_number: number
          technique_tags: string[]
          flagged: boolean
          sent_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          lead_id: string
          channel: MessageChannel
          variant: MessageVariant
          body: string
          status?: MessageStatus
          follow_up_number?: number
          technique_tags?: string[]
          flagged?: boolean
          sent_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          lead_id?: string
          channel?: MessageChannel
          variant?: MessageVariant
          body?: string
          status?: MessageStatus
          follow_up_number?: number
          technique_tags?: string[]
          flagged?: boolean
          sent_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      draft_feedback: {
        Row: {
          id: string
          draft_id: string | null
          lead_id: string | null
          zona: string | null
          original_text: string
          final_text: string
          diff: string
          technique_tags: string[]
          outcome: 'replied' | 'interested' | 'signed_up' | 'declined' | null
          created_at: string
        }
        Insert: {
          id?: string
          draft_id?: string | null
          lead_id?: string | null
          zona?: string | null
          original_text: string
          final_text: string
          diff: string
          technique_tags?: string[]
          outcome?: 'replied' | 'interested' | 'signed_up' | 'declined' | null
          created_at?: string
        }
        Update: {
          id?: string
          draft_id?: string | null
          lead_id?: string | null
          zona?: string | null
          original_text?: string
          final_text?: string
          diff?: string
          technique_tags?: string[]
          outcome?: 'replied' | 'interested' | 'signed_up' | 'declined' | null
          created_at?: string
        }
        Relationships: []
      }
      learned_rules: {
        Row: {
          id: string
          text: string
          status: 'active' | 'retired'
          source_ids: string[]
          created_at: string
        }
        Insert: {
          id?: string
          text: string
          status?: 'active' | 'retired'
          source_ids?: string[]
          created_at?: string
        }
        Update: {
          id?: string
          text?: string
          status?: 'active' | 'retired'
          source_ids?: string[]
          created_at?: string
        }
        Relationships: []
      }
      plan_weeks: {
        Row: { week: number; label: string; start_date: string; end_date: string; goal: string }
        Insert: { week: number; label: string; start_date: string; end_date: string; goal?: string }
        Update: { week?: number; label?: string; start_date?: string; end_date?: string; goal?: string }
        Relationships: []
      }
      plan_tasks: {
        Row: {
          key: string
          week: number
          person: 'alex' | 'anthony' | 'shared'
          title: string
          steps: string[]
          due: string | null
          position: number
          status: 'active' | 'removed'
          first_seen_at: string
          updated_at: string
          done: boolean
          done_by: string | null
          done_at: string | null
        }
        Insert: {
          key: string
          week: number
          person: 'alex' | 'anthony' | 'shared'
          title: string
          steps?: string[]
          due?: string | null
          position?: number
          status?: 'active' | 'removed'
          first_seen_at?: string
          updated_at?: string
          done?: boolean
          done_by?: string | null
          done_at?: string | null
        }
        Update: {
          key?: string
          week?: number
          person?: 'alex' | 'anthony' | 'shared'
          title?: string
          steps?: string[]
          due?: string | null
          position?: number
          status?: 'active' | 'removed'
          first_seen_at?: string
          updated_at?: string
          done?: boolean
          done_by?: string | null
          done_at?: string | null
        }
        Relationships: []
      }
      plan_gates: {
        Row: { n: number; date: string; text: string; owner: string }
        Insert: { n: number; date: string; text: string; owner?: string }
        Update: { n?: number; date?: string; text?: string; owner?: string }
        Relationships: []
      }
      plan_sync: {
        Row: { id: number; last_synced_at: string | null; doc_modified_time: string | null; error: string | null }
        Insert: { id?: number; last_synced_at?: string | null; doc_modified_time?: string | null; error?: string | null }
        Update: { id?: number; last_synced_at?: string | null; doc_modified_time?: string | null; error?: string | null }
        Relationships: []
      }
      plan_seen: {
        Row: { user_id: string; last_seen_at: string }
        Insert: { user_id: string; last_seen_at?: string }
        Update: { user_id?: string; last_seen_at?: string }
        Relationships: []
      }
      ranking_config: {
        Row: {
          id: string
          weights: RankWeights
          version: number
          updated_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          weights: RankWeights
          version: number
          updated_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          weights?: RankWeights
          version?: number
          updated_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      ranking_events: {
        Row: {
          id: string
          photographer_id: string | null
          event: 'impression' | 'click' | 'booking'
          position: number | null
          config_version: number | null
          created_at: string
        }
        Insert: {
          id?: string
          photographer_id?: string | null
          event: 'impression' | 'click' | 'booking'
          position?: number | null
          config_version?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          photographer_id?: string | null
          event?: 'impression' | 'click' | 'booking'
          position?: number | null
          config_version?: number | null
          created_at?: string
        }
        Relationships: []
      }
      recruiting_suppressions: {
        Row: {
          id: string
          email: string | null
          domain: string | null
          handle: string | null
          reason: string | null
          created_at: string
        }
        Insert: {
          id?: string
          email?: string | null
          domain?: string | null
          handle?: string | null
          reason?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          domain?: string | null
          handle?: string | null
          reason?: string | null
          created_at?: string
        }
        Relationships: []
      }
      recruiting_settings: {
        Row: { id: boolean; daily_send_cap: number }
        Insert: { id?: boolean; daily_send_cap?: number }
        Update: { id?: boolean; daily_send_cap?: number }
        Relationships: []
      }
      objection_log: {
        Row: { id: string; lead_id: string | null; tag: string; note: string | null; created_at: string }
        Insert: { id?: string; lead_id?: string | null; tag: string; note?: string | null; created_at?: string }
        Update: { id?: string; lead_id?: string | null; tag?: string; note?: string | null; created_at?: string }
        Relationships: []
      }
      recruiting_reports: {
        Row: { id: string; period_start: string; period_end: string; body: RecruitingReportBody; created_at: string }
        Insert: { id?: string; period_start: string; period_end: string; body: RecruitingReportBody; created_at?: string }
        Update: { id?: string; period_start?: string; period_end?: string; body?: RecruitingReportBody; created_at?: string }
        Relationships: []
      }
      recruiting_tasks: {
        Row: {
          id: string
          lead_id: string | null
          photographer_profile_id: string | null
          kind: RecruitingTaskKind
          detail: string
          resolved: boolean
          created_at: string
        }
        Insert: {
          id?: string
          lead_id?: string | null
          photographer_profile_id?: string | null
          kind: RecruitingTaskKind
          detail: string
          resolved?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          lead_id?: string | null
          photographer_profile_id?: string | null
          kind?: RecruitingTaskKind
          detail?: string
          resolved?: boolean
          created_at?: string
        }
        Relationships: []
      }
      photographer_packages: {
        Row: {
          id: string
          photographer_id: string
          name: string
          duration_minutes: number
          included_photos: number
          delivery_days: number
          price: number
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          photographer_id: string
          name: string
          duration_minutes: number
          included_photos: number
          delivery_days: number
          price: number
          sort_order?: number
          created_at?: string
        }
        Update: {
          name?: string
          duration_minutes?: number
          included_photos?: number
          delivery_days?: number
          price?: number
          sort_order?: number
        }
        Relationships: []
      }
      photographer_calendar_feeds: {
        Row: { photographer_id: string; token: string; created_at: string }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: []
      }
      message_templates: {
        Row: { id: string; user_id: string; title: string; body: string; created_at: string }
        Insert: { id?: string; user_id: string; title: string; body: string; created_at?: string }
        Update: { title?: string; body?: string }
        Relationships: []
      }
      favorites: {
        Row: { user_id: string; photographer_id: string; created_at: string }
        Insert: { user_id: string; photographer_id: string; created_at?: string }
        Update: { [_ in never]: never }
        Relationships: []
      }
      reviews: {
        Row: {
          id: string
          booking_id: string
          photographer_id: string
          client_id: string
          rating: number
          body: string | null
          created_at: string
          removed_at: string | null
          removed_reason: ReviewRemovalReason | null
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: []
      }
      booking_messages: {
        Row: {
          id: string
          booking_id: string | null
          conversation_id: string
          sender_id: string
          body: string
          kind?: 'user' | 'auto' | 'system'
          created_at: string
        }
        Insert: {
          id?: string
          booking_id?: string | null
          conversation_id: string
          sender_id: string
          body: string
          kind?: 'user' | 'auto' | 'system'
          created_at?: string
        }
        Update: {
          id?: string
          booking_id?: string | null
          conversation_id?: string
          sender_id?: string
          body?: string
          created_at?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          id: string
          client_id: string
          photographer_id: string
          created_by: string | null
          created_at: string
          client_last_read_at: string | null
          photographer_last_read_at: string | null
          client_last_notified_at: string | null
          photographer_last_notified_at: string | null
        }
        Insert: {
          id?: string
          client_id: string
          photographer_id: string
          created_by?: string | null
          created_at?: string
          client_last_read_at?: string | null
          photographer_last_read_at?: string | null
          client_last_notified_at?: string | null
          photographer_last_notified_at?: string | null
        }
        Update: {
          [_ in never]: never
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      book_slot: {
        Args: { p_slot_id: string; p_ref_code?: string | null; p_package_id?: string | null }
        Returns: {
          id: string
          slot_id: string
          client_id: string
          status: 'pending' | 'confirmed' | 'cancelled' | 'completed'
          created_at: string
          source: BookingSource
        }
      }
      submit_delivery: {
        Args: { p_booking_id: string }
        Returns: Database['public']['Tables']['deliveries']['Row']
      }
      approve_delivery: {
        Args: { p_booking_id: string; p_by?: string }
        Returns: Database['public']['Tables']['deliveries']['Row']
      }
      report_delivery_issue: {
        Args: { p_booking_id: string; p_note: string }
        Returns: Database['public']['Tables']['deliveries']['Row']
      }
      claim_booking_email: {
        Args: { p_booking_id: string; p_kind: BookingEmailKind }
        Returns: {
          recipient_email: string | null
          recipient_name: string | null
          client_name: string | null
          photographer_name: string | null
          date: string
          start_time: string
          end_time: string
          base_price: number | null
          price_max: number | null
          payment_terms: string | null
          photographer_email: string | null
          reconfirm_token: string | null
        }[]
      }
      finalize_paid_booking: {
        Args: {
          p_slot_id: string
          p_client_id: string
          p_deposit_amount: number
          p_balance_amount: number
          p_stripe_checkout_session_id: string
          p_stripe_payment_intent_id: string
        }
        Returns: {
          id: string
          slot_id: string
          client_id: string
          status: 'pending' | 'confirmed' | 'cancelled' | 'completed'
          created_at: string
        }
      }
      finalize_balance_payment: {
        Args: {
          p_booking_id: string
          p_stripe_checkout_session_id: string
          p_stripe_payment_intent_id: string
        }
        Returns: {
          id: string
          slot_id: string
          client_id: string
          status: 'pending' | 'confirmed' | 'cancelled' | 'completed'
          created_at: string
        }
      }
      sign_photographer_contract: {
        Args: { [_ in never]: never }
        Returns: undefined
      }
      get_photographer_invite: {
        Args: { p_token: string }
        Returns: { display_name: string | null; state: 'valid' | 'expired' }[]
      }
      claim_photographer_invite: {
        Args: { p_token: string }
        Returns: undefined
      }
      expire_stale_bookings: {
        Args: { [_ in never]: never }
        Returns: number
      }
      reset_calendar_feed: {
        Args: { [_ in never]: never }
        Returns: string
      }
      calendar_feed_events: {
        Args: { p_token: string }
        Returns: {
          booking_id: string
          status: 'pending' | 'confirmed' | 'completed'
          date: string
          start_time: string
          end_time: string
          client_name: string | null
          package_name: string | null
        }[]
      }
      public_reviews: {
        Args: { p_photographer_id: string }
        Returns: {
          id: string
          rating: number
          body: string | null
          created_at: string
          client_first_name: string | null
        }[]
      }
      public_packages: {
        Args: { p_photographer_id: string }
        Returns: {
          id: string
          name: string
          duration_minutes: number
          included_photos: number
          delivery_days: number
          price: number
          sort_order: number
        }[]
      }
      public_photographer_cards: {
        Args: { [_ in never]: never }
        Returns: {
          photographer_id: string
          cover_image_url: string | null
          rating_avg: number | null
          review_count: number
          response_hours: number | null
          min_package_price: number | null
          photo_spots: string[]
        }[]
      }
      submit_review: {
        Args: { p_booking_id: string; p_rating: number; p_body?: string | null }
        Returns: Database['public']['Tables']['reviews']['Row']
      }
      remove_review: {
        Args: { p_review_id: string; p_reason: ReviewRemovalReason; p_admin_email: string }
        Returns: undefined
      }
      due_booking_reminders: {
        Args: { p_kind: 'reminder_48h' | 'reminder_day' | 'reminder_7d' | 'reminder_72h' | 'reminder_24h' | 'reconfirm_14d' | 'reconfirm_admin' }
        Returns: { booking_id: string }[]
      }
      public_photographers: {
        Args: { p_id?: string | null }
        Returns: {
          id: string
          display_name: string | null
          bio: string | null
          city: string | null
          specialty: string | null
          specialty_other: string | null
          base_price: number | null
          price_max: number | null
          hourly_rate_cents: number | null
          session_duration_minutes: number | null
          instagram_url: string | null
          social_links: SocialLink[]
          weekly_availability: WeeklyAvailability
        }[]
      }
      public_open_slots: {
        Args: { p_photographer_id?: string | null }
        Returns: {
          id: string
          photographer_id: string
          date: string
          start_time: string
          end_time: string
        }[]
      }
      public_portfolio: {
        Args: { p_photographer_id: string }
        Returns: {
          id: string
          image_url: string
          caption: string | null
          sort_order: number
        }[]
      }
      public_photographer_indexable: {
        Args: { p_id: string }
        Returns: boolean
      }
      is_setup_complete: {
        Args: { p_id: string }
        Returns: boolean
      }
      admin_audience_count: {
        Args: { p_audience: string }
        Returns: number
      }
      send_admin_broadcast: {
        Args: {
          p_broadcast_id: string
          p_title: string
          p_body: string
          p_link: string | null
          p_audience: string
          p_admin_id: string
        }
        Returns: number
      }
      send_delivery_reminders: {
        Args: { [_ in never]: never }
        Returns: number
      }
      hold_slot: {
        Args: { p_slot_id: string }
        Returns: string
      }
      book_held_slot: {
        Args: {
          p_slot_id: string
          p_client_id: string
          p_ref_code?: string | null
          p_occurrence_start?: string | null
        }
        Returns: string
      }
      release_hold: {
        Args: { p_slot_id: string }
        Returns: undefined
      }
      expire_stale_holds: {
        Args: { [_ in never]: never }
        Returns: number
      }
      client_calendar_slots: {
        Args: { [_ in never]: never }
        Returns: {
          slot_id: string
          photographer_id: string
          photographer_name: string | null
          specialty: string | null
          bio: string | null
          avatar_url: string | null
          instagram_url: string | null
          tiktok_url: string | null
          slot_date: string
          start_time: string
          end_time: string
          place_name: string | null
          base_price: number | null
          hourly_rate_cents: number | null
          status: string
          rrule: string | null
          starts_at: string | null
          ends_at: string | null
          exdates: string[] | null
        }[]
      }
      refresh_setup_complete: {
        Args: { p_id: string }
        Returns: boolean
      }
      public_indexable_photographer_ids: {
        Args: { [_ in never]: never }
        Returns: string[]
      }
      accept_photographer_terms: {
        Args: { p_version: string }
        Returns: undefined
      }
      start_conversation: {
        Args: { p_photographer_id: string }
        Returns: string
      }
      mark_conversation_read: {
        Args: { p_conversation_id: string }
        Returns: undefined
      }
      claim_message_notification: {
        Args: { p_message_id: string; p_sender_id: string }
        Returns: {
          recipient_email: string | null
          recipient_name: string | null
          recipient_role: 'client' | 'photographer'
          sender_name: string | null
          conversation_id: string
        }[]
      }
      refresh_weekly_slots: {
        Args: { [_ in never]: never }
        Returns: undefined
      }
      join_waitlist: {
        Args: {
          p_email: string
          p_role: WaitlistRole
          p_graduation_date?: string | null
          p_market?: string | null
          p_utm_source?: string | null
          p_utm_medium?: string | null
          p_utm_campaign?: string | null
        }
        Returns: string
      }
      unsubscribe_waitlist: {
        Args: { p_token: string }
        Returns: boolean
      }
    }
    Enums: {
      user_role: 'photographer' | 'client'
      booking_status: 'pending' | 'confirmed' | 'cancelled' | 'completed'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type UserRole = Database['public']['Enums']['user_role']
export type BookingStatus = Database['public']['Enums']['booking_status']
export type PaymentStatus = 'pending' | 'paid'
export type PhotographerProfile = Database['public']['Tables']['photographer_profiles']['Row']
export type PortfolioPhoto = Database['public']['Tables']['portfolio_photos']['Row']
export type AvailabilitySlot = Database['public']['Tables']['availability_slots']['Row']
export type Booking = Database['public']['Tables']['bookings']['Row']
export type BookingMessage = Database['public']['Tables']['booking_messages']['Row']
export type Lead = Database['public']['Tables']['leads']['Row']
export type WaitlistSignup = Database['public']['Tables']['waitlist_signups']['Row']
export type PhotographerPackage = Database['public']['Tables']['photographer_packages']['Row']
export type Review = Database['public']['Tables']['reviews']['Row']
export type MessageTemplate = Database['public']['Tables']['message_templates']['Row']
