// Optional LLM for the recruiting agent. Server-only. Disabled unless
// ANTHROPIC_API_KEY is set: every entry point returns null when it is absent, so
// the agent falls back to its deterministic path at no cost. The model (a cheap
// one by default) comes from RECRUITING_MODEL. The big static prompt is sent as
// a cacheable block so repeated calls are prompt-cached.

import 'server-only'

const ENDPOINT = 'https://api.anthropic.com/v1/messages'

export function isModelEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

function modelName(): string {
  return process.env.RECRUITING_MODEL || 'claude-haiku-5-5'
}

// Low-level call. `system` is the static, cacheable instruction block; `user`
// carries the per-call variable part. Returns the text, or null on any failure
// (callers must handle null by falling back to the deterministic path).
async function call(system: string, user: string, maxTokens: number): Promise<string | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) return null
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: modelName(),
        max_tokens: maxTokens,
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: user }],
      }),
    })
    if (!res.ok) {
      console.error('Recruiting model call failed:', res.status, await res.text())
      return null
    }
    const data = (await res.json()) as { content?: { type: string; text?: string }[] }
    const text = data.content
      ?.filter((b) => b.type === 'text')
      .map((b) => b.text ?? '')
      .join('')
      .trim()
    return text || null
  } catch (err) {
    console.error('Recruiting model call errored:', err)
    return null
  }
}

// A first-contact draft body (plain text). ~400 tokens is plenty for 160 words.
export function draftWithModel(system: string, user: string): Promise<string | null> {
  return call(system, user, 400)
}

// A JSON reply (parsed and zod-validated by the caller). Larger budget.
export function jsonWithModel(system: string, user: string): Promise<string | null> {
  return call(system, user, 1200)
}
