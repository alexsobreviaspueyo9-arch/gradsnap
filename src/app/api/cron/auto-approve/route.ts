import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { slotDateTime } from '@/lib/date'
import { releasePayout } from '@/lib/payouts'
import { shouldAutoApprove, needsReminder } from '@/lib/delivery-maintenance'
import { runDeliverReminders } from '@/lib/deliver-reminders'
import { runFollowUps } from '@/lib/recruiting/follow-up-runner'
import { runRecruitingTasks } from '@/lib/recruiting/tasks-runner'
import { syncPlan } from '@/lib/plan/sync'
import { deliveryApprovedNotification, deliveryReminderNotification } from '@/lib/notifications/templates'

export const dynamic = 'force-dynamic'

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  const header = request.headers.get('authorization') ?? ''
  if (!secret) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const given = Buffer.from(header)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

type Ctx = { photographerUserId: string | null; clientName: string; sessionEndISO: string }

// Vercel Cron (daily; Hobby plan caps crons at once/day). Timestamps are
// absolute, so cadence only affects latency, not correctness. Auto-approves
// overdue reviews and reminds
// photographers who still owe photos. Idempotent: approvals move off 'submitted',
// reminders check for an existing reminder notification.
export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const service = createServiceClient()
  const now = new Date()

  // Recruiting: follow-up drafts + close exhausted leads (section 3), then the
  // stuck-detector and zero-bookings alert (section 4).
  const followUps = await runFollowUps(service)
  const tasks = await runRecruitingTasks(service)
  // Daily fallback for the admin Home plan; the outcome lands in plan_sync.
  await syncPlan()

  const { data: deliveries } = await service
    .from('deliveries')
    .select('id, booking_id, status, review_deadline')
    .in('status', ['submitted', 'awaiting_photos'])
  if (!deliveries || deliveries.length === 0) {
    return NextResponse.json({ approved: 0, reminded: 0, followUps, tasks })
  }

  // Batch the booking / slot / people lookups.
  const bookingIds = deliveries.map((d) => d.booking_id)
  const { data: bookings } = await service
    .from('bookings')
    .select('id, slot_id, client_id, occurrence_start')
    .in('id', bookingIds)
  const slotIds = [...new Set((bookings ?? []).map((b) => b.slot_id))]
  const clientIds = [...new Set((bookings ?? []).map((b) => b.client_id))]
  const [{ data: slots }, { data: clients }] = await Promise.all([
    service.from('availability_slots').select('id, date, start_time, starts_at, photographer_id').in('id', slotIds),
    service.from('profiles').select('id, full_name').in('id', clientIds),
  ])
  const photographerIds = [...new Set((slots ?? []).map((s) => s.photographer_id))]
  const { data: photographers } = await service
    .from('photographer_profiles')
    .select('id, user_id')
    .in('id', photographerIds)

  const bookingById = new Map((bookings ?? []).map((b) => [b.id, b]))
  const slotById = new Map((slots ?? []).map((s) => [s.id, s]))
  const nameById = new Map((clients ?? []).map((c) => [c.id, c.full_name ?? 'A client']))
  const photogUserBySlotPhotog = new Map((photographers ?? []).map((p) => [p.id, p.user_id]))

  function ctxFor(bookingId: string): Ctx {
    const b = bookingById.get(bookingId)
    const s = b ? slotById.get(b.slot_id) : undefined
    return {
      photographerUserId: s ? (photogUserBySlotPhotog.get(s.photographer_id) ?? null) : null,
      clientName: b ? (nameById.get(b.client_id) ?? 'A client') : 'A client',
      sessionEndISO:
        b?.occurrence_start ?? s?.starts_at ?? (s ? slotDateTime(s.date, s.start_time).toISOString() : ''),
    }
  }

  let approved = 0
  let reminded = 0

  for (const d of deliveries) {
    const ctx = ctxFor(d.booking_id)
    const sessionHref = `/photographer/sessions/${d.booking_id}`

    if (shouldAutoApprove(d.status, d.review_deadline, now)) {
      await service
        .from('deliveries')
        .update({ status: 'approved', approved_at: now.toISOString(), approved_by: 'auto' })
        .eq('id', d.id)
        .eq('status', 'submitted')
      await service
        .from('payout_ledger')
        .update({ status: 'eligible', eligible_at: now.toISOString() })
        .eq('booking_id', d.booking_id)
        .eq('status', 'pending')
      if (ctx.photographerUserId) {
        const n = deliveryApprovedNotification({ clientName: ctx.clientName, sessionHref })
        await service.from('notifications').insert({
          user_id: ctx.photographerUserId,
          type: 'delivery_approved',
          title: n.title,
          body: n.body,
          link: n.link,
          source: 'system',
        })
      }
      // TODO(payments, policy v1): policy pays out 48h after the session ends,
      // not on delivery approval. Deferred — see docs/payments.md.
      await releasePayout(d.booking_id)
      approved += 1
      continue
    }

    // Reminder (idempotent: skip if one already exists for this session).
    const { data: existing } = await service
      .from('notifications')
      .select('id')
      .eq('type', 'delivery_reminder')
      .eq('link', sessionHref)
      .limit(1)
    const alreadyReminded = (existing?.length ?? 0) > 0
    if (ctx.photographerUserId && needsReminder(d.status, ctx.sessionEndISO, now, alreadyReminded)) {
      const n = deliveryReminderNotification({ clientName: ctx.clientName, sessionHref })
      await service.from('notifications').insert({
        user_id: ctx.photographerUserId,
        type: 'delivery_reminder',
        title: n.title,
        body: n.body,
        link: n.link,
        source: 'system',
      })
      reminded += 1
    }
  }

  // B) "Send photos" reminders (structured, with CTA + email). Idempotent.
  const remindersEmailed = await runDeliverReminders(service)

  return NextResponse.json({ approved, reminded, remindersEmailed, followUps, tasks })
}
