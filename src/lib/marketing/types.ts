// Convenience row aliases for the marketing tables.
import type { Database } from '@/types/database'

export type MarketingFormula = Database['public']['Tables']['marketing_formulas']['Row']
export type MarketingPost = Database['public']['Tables']['marketing_posts']['Row']
