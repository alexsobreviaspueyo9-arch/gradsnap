# GradSnap — Payments

How money moves between the student, the photographer and GradSnap once
payments go live. **Status: planned and dormant.** The `PAYMENTS_ENABLED` flag
stays off until **Gate 4**; nothing in this document is active before then.

The money rules below are the intended target. The repo already has dormant,
pure helpers for the maths — `src/lib/fees.ts` and
`src/lib/cancellation-policy.ts` — but they currently model an older, more
detailed policy. See **Reconcile with current code** at the end before building.

## The flow

- The **student pays the session price plus a 6% booking fee**, with a
  **minimum fee of $6**. (`CLIENT_FEE_RATE = 0.06`, `CLIENT_FEE_MINIMUM = 6`.)
- The **photographer receives the session price minus 15%** commission on
  GradSnap bookings. (`COMMISSION_RATE.gradsnap = 0.15`; a photographer's own
  referral is 0%.)
- **GradSnap keeps the 6% booking fee plus the 15% commission.**
- The payment is **captured in full when the booking is made**, and the
  photographer's share is **transferred after the session is marked complete**.

| Who | Pays / receives |
|-----|-----------------|
| Student | Session price + 6% fee (min $6) |
| Photographer | Session price − 15% |
| GradSnap | 6% fee + 15% commission |

## Stripe

- **Stripe Connect, Express accounts** for photographers. Each photographer
  onboards once and Stripe holds their identity and payout details; GradSnap
  never stores card or bank data.
- **Separate charges and transfers.** GradSnap charges the student on the
  platform account at booking, then creates a transfer to the photographer's
  connected account after the session is complete. This keeps the capture and
  the payout as two independent steps, which matches the "pay now, transfer
  later" flow.
- Stripe takes its processing fee on the charge (roughly **2.9% + $0.30** per
  card payment); Connect/payout costs come out of GradSnap's share, not the
  photographer's.

## The ledger

One **ledger table in Supabase** is the source of truth for every money
movement, written from the Stripe webhook. It records three kinds of row:

- **payment** — the student's charge at booking.
- **transfer** — the photographer's payout after completion.
- **refund** — any money returned to the student.

Suggested fields (described, not a schema):

| Field | Meaning |
|-------|---------|
| `id` | Ledger row id |
| `booking_id` | The booking this row belongs to |
| `type` | `payment`, `transfer` or `refund` |
| `stripe_id` | The Stripe object id (PaymentIntent, Transfer or Refund) |
| `amount_cents` | Amount in cents (always positive; `type` gives direction) |
| `currency` | `usd` |
| `status` | Stripe status (e.g. succeeded, pending, failed) |
| `created_at` | When the row was written |

The ledger, not the booking row, answers "what has actually moved". Writes are
idempotent on `stripe_id` so a re-delivered webhook never double-counts.

## Refunds

Based on the draft deposit and cancellation policy in the repo
(`src/lib/cancellation-policy.ts`).

- **Student cancels 48 hours or more before the session:** full refund
  (session price + fee returned).
- **Student cancels later than that:** refunded per the cancellation policy (no
  automatic full refund).
- **Photographer cancels (any time):** **full refund to the student** (session
  price + fee) **and an alert to an admin**, so we can follow up with the
  student and the photographer.

Refunds are issued through Stripe and recorded as `refund` rows in the ledger.
Stripe keeps its processing fee on a refund, so GradSnap absorbs that cost on a
full refund unless a photographer penalty applies.

## Worked example — a $200 session

| Line | Amount |
|------|--------|
| Session price | $200.00 |
| Booking fee (6%) | $12.00 |
| **Student pays** | **$212.00** |
| Booking fee to GradSnap | $12.00 |
| Commission to GradSnap (15% of $200) | $30.00 |
| **GradSnap gross** | **≈ $42.00** |
| Stripe processing (≈ 2.9% + $0.30 on $212, plus Connect/payout costs) | ≈ $7 |
| **GradSnap net** | **≈ $34.88** |
| Photographer receives ($200 − 15%) | $170.00 |

So on a $200 session the student pays **$212**, GradSnap's gross is about
**$42**, and after Stripe's fees GradSnap nets about **$34.88**. The
photographer is transferred **$170** after the session is marked complete. (Net
figures are approximate; the exact Stripe fee depends on the card and account.)

## Reconcile with current code

The dormant helpers implement an **earlier, more detailed policy** than the flow
above. Decide which to ship and align the code and this doc before building:

- **Capture timing.** This doc: full price captured at booking.
  `src/lib/fees.ts` currently models a **50% deposit + the full fee at booking**,
  with the **remaining 50% charged 72h before** the session
  (`DEPOSIT_RATE = 0.5`, `BALANCE_CHARGE_HOURS_BEFORE = 72`) and the payout 48h
  after (`PAYOUT_HOURS_AFTER = 48`).
- **Student refunds.** This doc: **full refund at 48h or more**.
  `src/lib/cancellation-policy.ts` currently uses **tiers** — 100% at ≥14 days,
  75% at ≥7 days, 50% at ≥72h, 0% later — plus a 24h grace window and a
  separate photographer-penalty schedule.
- **Admin alert on photographer cancel** is specified here but is not yet part
  of the cancellation helper.

Until Gate 4, both this doc and those helpers are reference only.
