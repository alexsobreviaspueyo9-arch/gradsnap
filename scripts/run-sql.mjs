// Run a .sql file against the Supabase project in .env.local, via the Supabase
// Management API (same backend as the dashboard SQL Editor). No psql / CLI needed.
//
// One-time setup: create a Personal Access Token at
// https://supabase.com/dashboard/account/tokens and add it to .env.local as
//   SUPABASE_ACCESS_TOKEN=sbp_...
// The project ref is read from NEXT_PUBLIC_SUPABASE_URL.
//
// Usage: node scripts/run-sql.mjs supabase/migrations/20261216_recruiting_metrics.sql
//        node scripts/run-sql.mjs --dry supabase/migrations/foo.sql   # print, don't run

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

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

function projectRef(url) {
  const m = (url || '').match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)
  if (!m) throw new Error(`Cannot read project ref from NEXT_PUBLIC_SUPABASE_URL: ${url || '(missing)'}`)
  return m[1]
}

async function main() {
  const args = process.argv.slice(2)
  const dry = args.includes('--dry')
  const file = args.find((a) => !a.startsWith('--'))
  if (!file) throw new Error('Usage: node scripts/run-sql.mjs <path-to.sql> [--dry]')

  const sql = readFileSync(resolve(root, file), 'utf8')
  if (dry) {
    console.log(sql)
    return
  }

  const env = loadEnv()
  const token = env.SUPABASE_ACCESS_TOKEN
  if (!token) {
    throw new Error(
      'SUPABASE_ACCESS_TOKEN missing from .env.local. Create one at ' +
        'https://supabase.com/dashboard/account/tokens and add SUPABASE_ACCESS_TOKEN=sbp_...'
    )
  }
  const ref = projectRef(env.NEXT_PUBLIC_SUPABASE_URL)

  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  })

  const body = await res.text()
  if (!res.ok) {
    console.error(`SQL failed (HTTP ${res.status}) on ${file}:`)
    console.error(body)
    process.exit(1)
  }
  console.log(`OK: ${file} ran on project ${ref}.`)
  if (body && body !== '[]') console.log(body)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
