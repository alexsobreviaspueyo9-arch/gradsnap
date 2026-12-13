# GradSnap — Payments

How money moves between the student, the photographer and GradSnap once
payments go live. **Status: planned and dormant.** The `PAYMENTS_ENABLED` flag
stays off until **Gate 4**; nothing in this document is active before then.

**Source of truth:** `docs/policy/deposit-cancellation-policy-v1.md` (draft v1,
2026-11-17). If this doc ever disagrees with it, the policy wins. Every number
below lives in code in **`src/lib/policy.ts`** (used by the maths in
`src/lib/fees.ts` and `src/lib/cancellation-policy.ts` and by all UI copy), so
the doc, the logic and the pages cannot drift.

## The flow

- The **student sees one all-in price**: the photographer's session price plus
  a **6% booking fee, minimum $6**. The receipt itemizes it.
  (`CLIENT_FEE_RATE = 0.06`, `CLIENT_FEE_MINIMUM = 6`.)
- **At booking the student pays a 50% deposit plus the full booking fee.** The
  card is saved and the **remaining 50% is charged automatically 72 hours before
  the session**. If that charge fails, the student has **24 hours** to fix it or
  the booking is treated as an under-72h cancellation.
  (`DEPOSIT_RATE = 0.5`, `BALANCE_CHARGE_HOURS_BEFORE = 72`,
  `BALANCE_FIX_GRACE_HOURS = 24`.)
- **Sessions booked less than 72 hours ahead:** the student pays 100% at booking.
- The **photographer receives the session price minus 15% commission** on
  GradSnap bookings (0% on their own referrals), **paid 48 hours after the
  session ends**, unless the student opens a problem report in that window.
  (`COMMISSION_RATE.gradsnap = 0.15`, `PAYOUT_HOURS_AFTER = 48`.)
- **GradSnap keeps the 6% booking fee plus the 15% commission.** The booking fee
  is non-refundable once the 24-hour booking grace ends, except when the
  photographer or GradSnap cancels.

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
  platform account (deposit + fee at booking, balance 72h before), then creates
  a transfer to the photographer's connected account **48h after the session
  ends**. Capture and payout stay two independent steps.
- Stripe takes its processing fee on the charge (roughly **2.9% + $0.30** per
  card payment); Connect/payout costs come out of GradSnap's share, not the
  photographer's.

### Dormant Stripe flow status

The dormant Stripe code does **not** yet implement the policy timing above; it
still carries an older flow, and aligning it is **deferred** (like delivery
enforcement). The gaps, each marked `TODO(payments, policy v1)` in code:

- `src/lib/stripe-checkout.ts` charges the **full** price at booking (should be
  50% deposit + fee, card saved; full only if <72h ahead) — and duplicates the
  deposit flow in `app/dashboard/client/photographers/[id]/actions.ts`
  (`app/client/calendar/actions.ts` still uses the full-capture path).
- The deposit flow charges the **balance after the session** (on mark-complete,
  `app/dashboard/photographer/bookings/actions.ts`) rather than auto-charging it
  **72h before** off a saved card.
- `src/lib/payouts.ts` is released on **delivery approval** (`api/cron/auto-approve`)
  rather than **48h after the session ends**.

When payments are built, collapse to one booking flow and move the balance and
payout timing onto the policy schedule. Nothing here runs while
`PAYMENTS_ENABLED` is off.

## The ledger

One **ledger table in Supabase** is the source of truth for every money
movement, written from the Stripe webhook. It records three kinds of row:

- **payment** — the student's charges (deposit + fee at booking, balance 72h
  before the session).
- **transfer** — the photographer's payout, 48h after the session ends.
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

## Refunds when the student cancels

The service fee is **not** refunded except in the 24-hour booking grace or when
the photographer cancels. Session-price refund by how far ahead they cancel
(`CLIENT_REFUND_TIERS`, `LATE_REFUND_RATE`):

| Student cancels | Session price refunded | Photographer keeps |
|-----------------|------------------------|--------------------|
| Within 24h of booking, session 7+ days away (grace; fee also refunded) | 100% | 0% |
| 14 days or more before | 100% | 0% |
| 7 to 13 days before | 75% | 25% |
| 72 hours to 6 days before | 50% | 50% (the deposit) |
| Under 72 hours, or no-show | 0% | 100% |

Refunds go back to the original card; no stored credit. The 15% commission
applies to whatever the photographer keeps.

## Refunds when the photographer cancels

- The student always gets a **100% refund, booking fee included**, plus an
  **alert to an admin** to follow up.
- **Penalty, deducted from the next payout** (`PHOTOGRAPHER_PENALTIES`,
  `PHOTOGRAPHER_LATE_PENALTY`): 7–13 days before, **$25**; under 7 days, **$50**;
  under 72 hours or no-show, **$100** and the listing is paused until reviewed.
  No penalty for documented emergencies or official severe weather.
- **Three late cancellations in one season lead to suspension**
  (`LATE_CANCEL_PAUSE_THRESHOLD = 3`).
- GradSnap helps rebook at the same price; if the replacement costs more,
  GradSnap covers up to **$50** of the difference, and the student receives a
  **$25 credit**. _Reference only — not wired: the $25 credit depends on the
  open §10 decision on whether stored credit exists at all._

## Delivery, problems and disputes

_Numbers recorded in `policy.ts`; enforcement deferred (not built yet)._

- The photographer delivers the edited gallery within **10 days** (graduation
  sessions: **7 days**). Late delivery reduces the payout by **10% per extra
  week, up to 50%**.
- The student has **48 hours** after the session to flag a problem; the payout
  is held while GradSnap reviews (the 48h problem-report window already exists in
  the deliveries migration).
- GradSnap decides within **5 business days** after hearing both sides and can
  issue a partial or full refund.

## Worked example — a $200 session

| Line | Amount |
|------|--------|
| Session price | $200.00 |
| Booking fee (6%) | $12.00 |
| **Student pays at booking (50% deposit + fee)** | **$112.00** |
| Balance charged 72h before the session (other 50%) | $100.00 |
| **Student pays in total** | **$212.00** |
| Booking fee to GradSnap | $12.00 |
| Commission to GradSnap (15% of $200) | $30.00 |
| **GradSnap gross** | **≈ $42.00** |
| Stripe processing (≈ 2.9% + $0.30 on $212, plus Connect/payout costs) | ≈ $7 |
| **GradSnap net** | **≈ $34.88** |
| Photographer receives ($200 − 15%), 48h after the session ends | $170.00 |

So on a $200 session the student pays **$112 at booking** and **$100 72 hours
before**, GradSnap's gross is about **$42**, and after Stripe's fees GradSnap
nets about **$34.88**. The photographer is transferred **$170** 48 hours after
the session ends. (Net figures are approximate; the exact Stripe fee depends on
the card and account — see the open items.)

## Open items (policy §10 — not decided here)

- **Legal account holder** for payments: nothing goes live until advisors confirm.
- **Whether Stripe returns processing fees on refunds**, which changes how much
  each refund costs GradSnap. The code currently assumes they are *not* returned
  (a photographer penalty is floored at the unrecovered Stripe fee).
- **Whether stored credit / gift cards exist at all** — this draft refunds to the
  card, and it gates the $25 client credit above.
- Lawyer review and Virginia consumer-protection rules for deposits and refunds.
- Test the percentages with the first 3–5 photographers before locking them in.
