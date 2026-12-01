# GradSnap - to-do list

Updated: 2026-11-06 (English translation of Alex's original Spanish list). Mark done items with [x].

## Emails (domain gradsnap.app)
- [ ] Configure Resend as SMTP in Supabase (Authentication > Emails > SMTP Settings: host `smtp.resend.com`, port `465`, user `resend`, password = new API key, sender `no-reply@gradsnap.app`, name `GradSnap`). Raise the email rate limit to ~30/h.
- [ ] Sign-up test at https://www.gradsnap.app/register with a +alias test address: check the confirmation email arrives from `no-reply@gradsnap.app` and whether it lands in spam.
- [ ] After the test: ask Claude for the SQL to delete that test account.
- [ ] Contact email `hola@gradsnap.app` via Cloudflare Email Routing (free, forwards to Gmail).

## Photographer recruitment (phase 1 published, commit b9b523e)
- [x] Migration run, variables in Vercel, commit and push.
- [x] /admin/leads checked with the admin email.
- [x] Weekly agent running in GitHub Actions (Mondays 9:00 Virginia). If the local scheduled task is still around: `schtasks /Delete /TN "GradSnap find-leads" /F`.
- [ ] November 2027: renew `CLAUDE_CODE_OAUTH_TOKEN` (the one from `claude setup-token` lasts ~1 year).
- [x] Phase 2 published (commit 4f0cb24), SQL run, import and enrichment tested.
- [x] Concierge published (commit 209eb7d), SQL run.
- [ ] Test the concierge: lead in "Respondio" > "Crear perfil borrador" > open the link in incognito with a test photographer account > claim.
- [ ] Next phases: sending the outreach emails.

## Before the official launch
- [ ] Legal pages: privacy and terms + cookieless PostHog. Needs: owner, country and contact email.
- [ ] Booking confirmation email to the client (possible now: the domain is verified).
- [ ] Supabase free tier pauses after ~7 idle days: decide on Pro plan or accept the risk.

## Chat improvements
- [ ] New-message notice (badge on the site and/or email).
