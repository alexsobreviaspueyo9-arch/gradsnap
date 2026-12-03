-- Cancellation engine, step 3 (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- computeCancellation() (src/lib/cancellation/engine.ts) produces the breakdown;
-- these columns store it on the booking and mark who cancelled and whether it was
-- "late", which feeds the photographer reliability signal in ranking and the
-- 3-late-cancels listing pause. All dormant until PAYMENTS_ENABLED; the columns
-- are harmless when payments are off.

alter table public.bookings
  add column if not exists cancelled_by           text check (cancelled_by in ('client', 'photographer', 'no_show')),
  add column if not exists cancelled_at           timestamptz,
  add column if not exists cancelled_late         boolean not null default false,
  add column if not exists cancellation_breakdown jsonb;

-- Count late photographer cancellations per slot quickly (reliability window).
create index if not exists bookings_late_cancel_idx
  on public.bookings (cancelled_at)
  where cancelled_by = 'photographer' and cancelled_late;
