import { describe, expect, it, vi } from 'vitest'

// Stub next/og so importing the route doesn't pull the image renderer into tests.
vi.mock('next/og', () => ({ ImageResponse: class {} }))
// No authenticated user → the admin check must reject before anything else.
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}))

import { GET } from './route'

describe('render route auth', () => {
  it('rejects an unauthenticated request with 404', async () => {
    const res = await GET(new Request('http://localhost/api/marketing/render?postId=abc&slide=0'))
    expect(res.status).toBe(404)
  })
})
