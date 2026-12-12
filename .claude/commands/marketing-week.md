---
description: Plan GradSnap's unified content week across all approved markets - one calendar, each piece handed to the right subagent; brand-checker gates before the Approve queue.
---

Plan and fill **one unified GradSnap content week across every approved market**.
Humans publish everything; the only automation allowed is the WAITLIST comment →
private reply (the OpenReply port).

1. **Pick the markets to serve this week.** Only markets whose strategy is
   **approved** (`marketing_markets.status = 'approved'`) are in play. Read each
   one's `data/markets/<id>.json` for its locked angle.
2. **Weight the week by signal.** Pull last week's per-market waitlist counts
   (`waitlist_signups.market`, grouped by market) and give the markets that are
   converting more of the week's slots. One shared calendar, not one per market.
3. **Reuse photos/assets across markets.** When a shoot, render or AI brief fits
   more than one market, reuse it (different caption/market tag) instead of
   making a new asset. Set each post's `market`, plus the legacy `audience`
   where one maps (M1-M4), `tool`, and `ai_generated`.
4. **Draft the calendar** in `/admin/marketing`: Generate/Import for M1-M4,
   Import only for M5-M7 (no mapped audience). **strategist** locks the week's
   through-line across markets in one sentence.
5. **Hand each piece to its subagent** (see the `gradsnap-marketing` skill's Tool
   routing map):
   - caption / email / brief → **copywriter** (always humanized via ig-human)
   - reel / visual / AI shot / clip → **video-producer**
6. **brand-checker + `validatePost`** review EVERY piece (forbidden claims, no
   prices, hashtag cap, AI/paid labels, no VT logos). Fix anything blocked and
   re-check.
7. Only passing pieces go to the human **Approve** queue in `/admin/marketing`.
   Posts stay drafts until a human approves; then scheduling is **Postiz**.
8. **WAITLIST** — posts that ask people to comment a keyword are served by the
   OpenReply port (comment → private reply); humans still publish the post.
   Point each market's CTA at its per-market waitlist link (`/waitlist?market=<id>`).
9. Monday numbers → **analyst** (PostHog), broken out per market.
