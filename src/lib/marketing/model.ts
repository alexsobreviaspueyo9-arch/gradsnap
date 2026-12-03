// Optional LLM for the marketing agent. Server-only. Disabled unless
// ANTHROPIC_API_KEY is set — generateCalendar reports that instead of running.
// The model comes from MARKETING_MODEL (falls back to a cheap default). The big
// static system block is sent cacheable so repeated calls are prompt-cached.

import 'server-only'

const ENDPOINT = 'https://api.anthropic.com/v1/messages'

export function isModelEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

function modelName(): string {
  return process.env.MARKETING_MODEL || 'claude-haiku-5-5'
}

// Returns the text, or null on any failure (the caller surfaces an error).
export async function calendarWithModel(system: string, user: string, maxTokens = 8000): Promise<string | null> {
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
      console.error('Marketing model call failed:', res.status, await res.text())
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
    console.error('Marketing model call errored:', err)
    return null
  }
}
