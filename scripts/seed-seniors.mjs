// Seed / refresh the seniors marketing calendar from data/seniors_8_weeks.json.
// Upserts into marketing_posts matched by (audience, scheduled_for, channel,
// format), so re-running updates existing posts — including slides — instead of
// duplicating. Uses the Supabase service role from .env.local; admin-only RLS is
// unchanged. The render route and the Import box still run the validatePost
// guardrail; this loader trusts the already-reviewed file.
//
// Usage: npm run seed:seniors

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function loadEnv() {
  const env = {}
  let text = ''
  try {
    text = readFileSync(resolve(root, '.env.local'), 'utf8')
  } catch {
    throw new Error('.env.local not found')
  }
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
    if (!m) continue
    env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
  }
  return env
}

function utmUrl(siteUrl, channel, audience, postId) {
  const base = siteUrl.replace(/\/+$/, '')
  const medium = channel === 'email' ? 'email' : 'social'
  const params = new URLSearchParams({
    utm_source: channel,
    utm_medium: medium,
    utm_campaign: audience,
    utm_content: postId,
  })
  return `${base}/?${params.toString()}`
}

// Link posts to formulas by name; create a missing one minimally (same as Import).
async function ensureFormula(supabase, byName, name) {
  if (!name) return null
  if (byName.has(name)) return byName.get(name)
  const { data, error } = await supabase
    .from('marketing_formulas')
    .insert({ name, hook_type: 'imported' })
    .select('id, name')
    .single()
  if (error) throw new Error(`formula insert failed for "${name}": ${error.message}`)
  byName.set(data.name, data.id)
  return data.id
}

async function main() {
  const env = loadEnv()
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  const key = env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in .env.local')
  }
  const siteUrl = env.APP_URL || 'https://www.gradsnap.app'
  const supabase = createClient(url, key, { auth: { persistSession: false } })

  const posts = JSON.parse(readFileSync(resolve(root, 'data/seniors_8_weeks.json'), 'utf8'))

  // The upsert matches on (audience, channel, format, formula, scheduled_for);
  // two posts sharing that key would make the match ambiguous, so reject it up
  // front. `week` is deliberately out of the key so a post can be moved to a
  // different week (its date is what pins its identity).
  const keys = new Set()
  for (const p of posts) {
    const key = [p.audience || 'seniors', p.channel, p.format, p.formula ?? '-', p.scheduled_for ?? ''].join('|')
    if (keys.has(key)) throw new Error(`duplicate post identity in seed file: ${key}`)
    keys.add(key)
  }

  const { data: formulas, error: fErr } = await supabase.from('marketing_formulas').select('id, name')
  if (fErr) throw new Error(`cannot read marketing_formulas: ${fErr.message} (did you run the migrations?)`)
  const byName = new Map((formulas ?? []).map((f) => [f.name, f.id]))

  let inserted = 0
  let updated = 0
  for (const p of posts) {
    const audience = p.audience || 'seniors'
    const formulaId = await ensureFormula(supabase, byName, p.formula ?? null)
    const content = {
      audience,
      // Seniors seed is market M1; a post may override with its own `market`.
      market: p.market ?? 'M1',
      channel: p.channel,
      format: p.format,
      formula_id: formulaId,
      week: p.week,
      scheduled_for: p.scheduled_for ?? null,
      caption: p.caption,
      hashtags: p.hashtags ?? [],
      script: p.script ?? null,
      shot_list: p.shot_list ?? null,
      target_note: p.target_note ?? null,
      asset_note: p.asset_note ?? null,
      slides: p.slides ?? null,
    }

    // Match on (audience, channel, format, formula, scheduled_for) — not week —
    // so moving a post to a different week updates the existing row in place
    // instead of orphaning it or colliding with another post in that week.
    let query = supabase
      .from('marketing_posts')
      .select('id')
      .eq('audience', audience)
      .eq('channel', p.channel)
      .eq('format', p.format)
      .eq('scheduled_for', p.scheduled_for ?? '')
    query = formulaId ? query.eq('formula_id', formulaId) : query.is('formula_id', null)
    const { data: existing, error: selErr } = await query.maybeSingle()
    if (selErr) throw new Error(`select failed: ${selErr.message}`)

    if (existing) {
      const { error } = await supabase.from('marketing_posts').update(content).eq('id', existing.id)
      if (error) throw new Error(`update failed: ${error.message}`)
      updated += 1
    } else {
      const id = randomUUID()
      const { error } = await supabase
        .from('marketing_posts')
        .insert({ id, ...content, status: 'draft', utm_url: utmUrl(siteUrl, p.channel, audience, id) })
      if (error) throw new Error(`insert failed: ${error.message}`)
      inserted += 1
    }
  }

  console.log(`Seeded seniors: ${inserted} inserted, ${updated} updated, ${posts.length} total.`)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
