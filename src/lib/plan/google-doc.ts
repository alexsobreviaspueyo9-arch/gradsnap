import { JWT } from 'google-auth-library'

// Read-only access to the plan doc with a service account (drive.readonly).
// The key is only parsed in memory; never log it or put it in an error.

const DRIVE = 'https://www.googleapis.com/drive/v3/files'

function docId(): string {
  const id = process.env.PLAN_DOC_ID
  if (!id || !/^[\w-]+$/.test(id)) throw new Error('PLAN_DOC_ID is not set or invalid.')
  return id
}

let auth: JWT | null = null
function getAuth(): JWT {
  if (auth) return auth
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON
  if (!raw) throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not set.')
  let credentials: { client_email?: unknown; private_key?: unknown }
  try {
    credentials = JSON.parse(raw)
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.')
  }
  const { client_email: email, private_key: key } = credentials
  if (typeof email !== 'string' || typeof key !== 'string') {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON has no client_email/private_key.')
  }
  auth = new JWT({ email, key, scopes: ['https://www.googleapis.com/auth/drive.readonly'] })
  return auth
}

async function get(url: string): Promise<Response> {
  const { token } = await getAuth().getAccessToken()
  if (!token) throw new Error('Google returned no access token.')
  return fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
}

async function failed(res: Response, what: string): Promise<Error> {
  const hint = res.status === 404 || res.status === 403 ? ' Is the doc shared with the service account?' : ''
  return new Error(`Google ${what} failed (${res.status}).${hint}`)
}

export async function fetchDocModifiedTime(): Promise<string> {
  const res = await get(`${DRIVE}/${docId()}?fields=modifiedTime&supportsAllDrives=true`)
  if (!res.ok) throw await failed(res, 'files.get')
  const body = (await res.json()) as { modifiedTime?: string }
  if (!body.modifiedTime) throw new Error('Google files.get returned no modifiedTime.')
  return body.modifiedTime
}

export async function fetchDocMarkdown(): Promise<string> {
  const res = await get(`${DRIVE}/${docId()}/export?mimeType=${encodeURIComponent('text/markdown')}`)
  if (res.ok) return res.text()
  // Markdown export unavailable: rebuild the same lines from the Docs API.
  const docs = await get(`https://docs.googleapis.com/v1/documents/${docId()}`)
  if (!docs.ok) throw await failed(res, 'files.export')
  return docToMarkdown(await docs.json())
}

type TextRun = { content?: string; textStyle?: { bold?: boolean } }
type Paragraph = {
  elements?: { textRun?: TextRun }[]
  bullet?: unknown
  paragraphStyle?: { namedStyleType?: string }
}
export type GoogleDoc = { body?: { content?: { paragraph?: Paragraph }[] } }

// Headings -> "#"s, bullets -> "* ", all-bold paragraphs -> "**text**":
// exactly what parsePlan reads from the markdown export.
export function docToMarkdown(doc: GoogleDoc): string {
  const lines = (doc.body?.content ?? []).flatMap((el) => {
    const p = el.paragraph
    if (!p) return []
    const runs = (p.elements ?? []).flatMap((e) => (e.textRun ? [e.textRun] : []))
    const text = runs.map((r) => r.content ?? '').join('').trim()
    if (!text) return ['']
    const heading = /^HEADING_(\d)$/.exec(p.paragraphStyle?.namedStyleType ?? '')
    if (heading) return [`${'#'.repeat(Number(heading[1]))} ${text}`]
    if (p.bullet) return [`* ${text}`]
    const allBold = runs.filter((r) => r.content?.trim()).every((r) => r.textStyle?.bold)
    return [allBold ? `**${text}**` : text]
  })
  return lines.join('\n')
}
