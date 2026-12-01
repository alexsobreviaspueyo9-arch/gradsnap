# START HERE - GradSnap handoff for Toni

GradSnap is a marketplace where graduating students book graduation photographers. First market: Virginia Tech (Blacksburg, VA). Live site: https://gradsnap.vercel.app (domain gradsnap.app). This folder is a clean snapshot of Alex's project. Everything is in English.

## 1. The 60-second version
- Stack: Next.js 16 (App Router, TypeScript) + Tailwind v4 + shadcn/ui + Supabase (database, auth, storage) + Vercel hosting.
- Clients pay photographers directly. GradSnap does not touch money (Stripe code is dormant). No company exists yet, validating demand first.
- Every push to `master` on GitHub auto-deploys to Vercel. Be careful: `master` is the live site.

## 2. How to give this to Claude Code (so it has full context)
1. Get the code. Best way: ask Alex to add you as a collaborator to the private GitHub repo `alexsobreviaspueyo9-arch/gradsnap`, then `git clone` it. It is identical to this folder, plus git history. Fallback: unzip `GradSnap-Project-for-Toni.zip` (the zip in this same Drive folder).
2. Install Node.js 20+ and pnpm (`npm i -g pnpm`), and Claude Code (https://claude.com/claude-code).
3. In a terminal: `cd GradSnap-Project`, then `pnpm install`, then `claude`.
4. Claude Code reads `CLAUDE.md` automatically. That file is the working guide (stack, rules, file map, every screen). First message suggestion:
   > Read CLAUDE.md and START_HERE.md. I am Toni and I will work on how the site looks. Summarize the design rules and tell me which files control the landing page, then wait for my instructions.
5. Copy `.env.example` to `.env.local` and ask Alex for the real values privately (password manager or encrypted chat, never email or Drive). For design work you only need the Supabase URL and anon key. Without them the landing page still renders but dashboards will not load.
6. Run the site: `pnpm dev`, then open http://localhost:3000.

If `pnpm` complains with `ERR_PNPM_IGNORED_BUILDS`, call the tools directly: `node_modules/.bin/next dev`, `node_modules/.bin/tsc`, `node_modules/.bin/eslint`, `node_modules/.bin/vitest`.

## 3. Where to change how the site LOOKS
| I want to change... | Edit this |
|---|---|
| Colors, fonts, radius, dark mode, global styles | `src/app/globals.css` (design tokens, `@theme inline`) |
| Landing page (`/`) | `src/app/page.tsx` + `src/components/landing/*` (nav, hero, how-it-works, gallery-strip, final-cta, footer) |
| Photographer landing (`/fotografos`) | `src/app/fotografos/page.tsx` |
| Login / register screens | `src/app/(auth)/*` + `src/components/auth/*` |
| Dashboard header and tabs | `src/components/dashboard/dashboard-shell.tsx`, `dashboard-nav.tsx` |
| Client: find a photographer, calendar, booking | `src/components/client/*`, `src/components/availability-calendar.tsx` + `.css` |
| Photographer: profile, portfolio, availability, bookings | `src/components/photographer/*` |
| Chat | `src/components/chat/*` |
| Logo / wordmark | `src/components/brand/wordmark.tsx` |
| Page transitions | `src/components/motion/page-transition.tsx`, `src/app/template.tsx` |
| Social share image | `src/app/opengraph-image.tsx` |
| Never edit | `src/components/ui/*` (shadcn). Restyle via `globals.css` instead. |

Design rules that matter (full list in CLAUDE.md, "Design" section): violet = the one primary action per view; green = available/paid; amber = pending; red = destructive; glass effect only on floating bars; no text over photos; sentence case; text contrast >= 4.5:1; custom CSS classes use the `gs-` prefix; no Tailwind palette colors in app code.

## 4. What every file and folder is
| Path | What it is |
|---|---|
| `CLAUDE.md` | THE working guide for Claude Code. Read first. |
| `START_HERE.md` | This file. |
| `.env.example` | List of environment variables with empty values. Copy to `.env.local`. |
| `docs/HISTORY.md` | Full decision log: why things are the way they are. Read a section only when needed. |
| `docs/TODO.md` | Open tasks (English version of Alex's list). |
| `src/app/` | Pages and routes (Next.js App Router). See the map below. |
| `src/components/` | UI components, grouped by area (landing, client, photographer, chat, ui...). |
| `src/lib/` | Helpers: Supabase clients, dates, prices, chat, emails, analytics, leads parser. |
| `src/proxy.ts` | Middleware (named `proxy` in Next 16): auth and role redirects. |
| `src/types/database.ts` | TypeScript types of the database. Updated by hand when the schema changes. |
| `supabase/schema.sql` | Whole database schema, security rules and triggers. Run by hand in the Supabase SQL Editor. |
| `supabase/migrations/` | Newer SQL changes (recruitment leads, draft profiles, invites). Also run by hand. |
| `supabase/tests/launch-hardening.sql` | Security attack tests, rolled back at the end. Run only in the SQL Editor. |
| `scripts/` | Photographer recruitment tools (`find-leads.mjs`, `enrich-leads.mjs`). Not needed for design work. |
| `.github/workflows/find-leads.yml` | Weekly job that finds new photographer leads (Mondays). |
| `public/` | Static files. |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.npmrc` | Dependencies and pnpm setup. |
| `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `vitest.config.mts`, `components.json` | Tool configuration. |
| `README.md` | Default Next.js readme, ignore. |

### Route map (`src/app/`)
- `page.tsx` landing | `(auth)/` login, register, verify-email | `auth/callback` | `onboarding/` role selection and photographer contract
- `dashboard/client/` overview, photographers (search and profile), messages
- `dashboard/photographer/` overview, profile, portfolio, availability, bookings, messages
- `fotografos/` photographer landing | `reclamar/[token]/` claim a draft profile | `admin/leads/` admin-only recruitment list
- `api/stripe/webhook` and `booking/balance-paid`: dormant payment code
- `preview-design/[screen]` design preview screens

## 5. Rules (short version - details in CLAUDE.md)
- Never test against the real database. Unit tests must not touch Supabase.
- Never commit secrets. `.env*` is git-ignored.
- One account = one role (client or photographer), forever.
- Clients need an account before browsing photographers. Do not make the listing public.
- Prices in US dollars. Times are America/New_York wall-clock.
- Keep analytics event names unchanged (see CLAUDE.md).
- Before committing run: `tsc`, `eslint`, `pnpm test`, `pnpm build`. Conventional commits in English (`feat:`, `fix:`, `chore:`).
- Database changes: append idempotent SQL to `supabase/schema.sql`, update `src/types/database.ts`, and ask Alex to run it in the Supabase SQL Editor. Do not run SQL yourself.
- Pushing to `master` deploys to production. For design experiments use a branch (Vercel gives each branch a preview URL) and ask Alex before merging.

## 6. Not included on purpose
`node_modules` and `.next` (reinstall with `pnpm install`), `.git` (use GitHub), all `.env*` files and secrets, `graphify-out/` (local code graph, optional: regenerate with `/graphify . --update`), and local Claude settings.

## 7. Ask Alex for
GitHub collaborator invite, Supabase and env values (privately), Vercel access if you need to see deploys, and a Supabase test account to log in on the live site.
