---
description: Refresh GradSnap's per-market strategy (M1-M7) once a month - one strategy file per market; humans approve each in the admin Strategy tab.
---

Refresh the strategy for each GradSnap market, one file per market. Run monthly.
Nothing here publishes; the agent only edits strategy files for a human to approve.

Markets (primary segmentation) live in `data/markets/<id>.json`:

| Id | Market |
|----|--------|
| M1 | Undergrad seniors |
| M2 | Greek life |
| M3 | Parents |
| M4 | Student orgs & clubs |
| M5 | Master's & PhD grads |
| M6 | International students & families |
| M7 | Photographers |

Each file: `{ id, label, positioning, messages[], channels[], promotions[], kpis[], status }`.

## Steps

1. **One market at a time.** Read the current `data/markets/<id>.json` and last
   month's signal for it: per-market waitlist counts
   (`waitlist_signups.market = '<id>'`) and that market's post KPIs in
   `/admin/marketing` (filter by market).
2. **Lock positioning** with the `gradsnap-marketing` skill. For a hard call,
   convene **marketing-council** (internal reasoning only, never quoted publicly).
3. **Rewrite the file's fields** (positioning, messages, channels, promotions,
   kpis) to the refreshed angle. Keep copy inside the guardrails below.
4. **Leave `status: "draft"`.** Approval is a human action in the admin **Strategy
   tab** (it flips `marketing_markets.status`); never write `"approved"` into a file.
5. Repeat for every market. Report which files changed and the one-line angle each.

## Guardrails

- No "free" claims, no invented numbers or proof, no prices, no Virginia Tech
  logos/mascot or implied endorsement. (`validatePost` / `facts.ts` enforce these
  on the posts that follow.)
- Strategy files are reference copy only — they never publish and never DM.
- Execution (turning an approved strategy into a week of posts) is
  [marketing-week.md](marketing-week.md).
