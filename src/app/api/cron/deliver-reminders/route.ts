import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { runDeliverReminders } from '@/lib/deliver-reminders'

export const dynamic = 'force-dynamic'

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  return given.length === expected.length && timingSafeEqual(given, expected)
}

// Manual / external trigger. The daily run is folded into /api/cron/auto-approve
// (Vercel Hobby caps cron jobs); pg_cron drives the in-app reminders every 5 min.
export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const emailed = await runDeliverReminders(createServiceClient())
  return NextResponse.json({ ok: true, emailed })
}
