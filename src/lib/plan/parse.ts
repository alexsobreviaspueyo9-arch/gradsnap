import { createHash } from 'node:crypto'

// Parses the weekly-plan Google Doc (exported as markdown) into weeks, tasks
// and gates. Pure: no I/O. Tolerant of bold/no bold, "to" or "-" date ranges
// and stray whitespace; anything it doesn't recognise is ignored.

export type Person = 'alex' | 'anthony' | 'shared'
export type ParsedWeek = { week: number; label: string; start_date: string; end_date: string; goal: string }
export type ParsedTask = {
  key: string
  week: number
  person: Person
  title: string
  steps: string[]
  due: string | null
  position: number
}
export type ParsedGate = { n: number; date: string; text: string; owner: string }
export type ParsedPlan = { weeks: ParsedWeek[]; tasks: ParsedTask[]; gates: ParsedGate[] }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?'
const RANGE_RE = new RegExp(`^${MONTH}\\s+(\\d{1,2})\\s*(?:to|-|–|—)\\s*(?:${MONTH}\\s+)?(\\d{1,2})`, 'i')
const GATE_RE = new RegExp(`^gate\\s+(\\d+)\\s*,\\s*${MONTH}\\s+(\\d{1,2})\\s*:\\s*(.+)$`, 'i')
const TITLE_CHIP_RE = new RegExp(`\\s*\\(((?:done\\s+)?(?:by\\s+)?${MONTH}\\s+\\d{1,2})\\)\\s*$`, 'i')
const HEADING_RE = /^(#{1,6})\s+(.*)$/
const WEEK_RE = /^week\s+(\d+)\s*:\s*(.+)$/i
const BOLD_LINE_RE = /^\*\*(.+?)\*\*$/
const BULLET_RE = /^[*\-+]\s+(.*)$/

// Remove markdown escapes (\$ \. \- \* \_ ...) and trailing backslashes/spaces.
export function unescapeMd(s: string): string {
  return s
    .replace(/\\([\\`*_{}[\]()#+\-.!$=|<>~&])/g, '$1')
    .replace(/[\s\\]+$/, '')
    .trim()
}

const clean = (s: string) => unescapeMd(s.replace(/\*\*/g, ''))
const monthIndex = (m: string) => MONTHS.indexOf(m.slice(0, 3).toLowerCase())
const pad = (n: number) => String(n).padStart(2, '0')

// Dates in the doc have no year: walk them in order and roll the year when
// the month goes backwards (Dec -> Jan).
function makeCalendar(startYear: number) {
  let year = startYear
  let last = -1
  return (month: number, day: number): string => {
    if (month < last) year++
    last = month
    return `${year}-${pad(month + 1)}-${pad(day)}`
  }
}

export function taskKey(week: number, person: Person, title: string): string {
  const normalized = title.toLowerCase().replace(/\s+/g, ' ').trim()
  return createHash('sha1').update(`${week}|${person}|${normalized}`).digest('hex')
}

type Draft = { week: number; person: Person; title: string; steps: string[]; due: string | null }

export function parsePlan(markdown: string, startYear: number): ParsedPlan {
  const weekCal = makeCalendar(startYear)
  const gateCal = makeCalendar(startYear)
  const weeks: ParsedWeek[] = []
  const drafts: Draft[] = []
  const gates: ParsedGate[] = []

  let section = ''
  let week: ParsedWeek | null = null
  let person: Person | null = null
  let task: Draft | null = null
  let inGoal = false

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.replace(/^(\s*>\s?)+/, '').trim()
    if (!line) {
      inGoal = false
      continue
    }

    const heading = HEADING_RE.exec(line)
    if (heading) {
      inGoal = false
      task = null
      const level = heading[1].length
      const text = clean(heading[2])
      if (level <= 2) {
        section = text.toLowerCase()
        week = null
        person = null
        continue
      }
      const w = WEEK_RE.exec(text)
      if (w) {
        week = parseWeek(Number(w[1]), w[2].trim(), weekCal)
        if (week) weeks.push(week)
        person = null
        inGoal = false
        continue
      }
      if (level === 3) week = null
      const name = text.toLowerCase()
      person = name === 'alex' || name === 'anthony' ? name : null
      continue
    }

    if (section.includes('summary')) {
      const gate = GATE_RE.exec(clean(line.replace(BULLET_RE, '$1')))
      if (gate) gates.push(parseGate(gate, gateCal))
      continue
    }
    if (!week) continue

    const text = clean(line)
    if (!person) {
      if (/^goal\s*:/i.test(text)) {
        week.goal = text.replace(/^goal\s*:\s*/i, '')
        inGoal = true
      } else if (inGoal) {
        week.goal += ` ${text}`
      }
      continue
    }

    const bold = BOLD_LINE_RE.exec(line)
    if (bold) {
      task = { week: week.week, person, title: clean(bold[1]), steps: [], due: null }
      drafts.push(task)
      continue
    }
    const bullet = BULLET_RE.exec(line)
    if (bullet && task) {
      const step = clean(bullet[1])
      const due = /^due\s*:\s*(.+)$/i.exec(step)
      if (due) task.due = due[1]
      else if (step) task.steps.push(step)
    }
  }

  return { weeks, tasks: finalizeTasks(drafts), gates }
}

function parseWeek(n: number, dates: string, cal: ReturnType<typeof makeCalendar>): ParsedWeek | null {
  const m = RANGE_RE.exec(dates)
  if (!m) return null
  const startMonth = monthIndex(m[1])
  const startDay = Number(m[2])
  const endDay = Number(m[4])
  // "Dec 28 to 3" with no second month means the next month.
  const endMonth = m[3] ? monthIndex(m[3]) : endDay < startDay ? (startMonth + 1) % 12 : startMonth
  const start_date = cal(startMonth, startDay)
  const end_date = cal(endMonth, endDay)
  return { week: n, label: dates.replace(/\s+/g, ' '), start_date, end_date, goal: '' }
}

function parseGate(m: RegExpExecArray, cal: ReturnType<typeof makeCalendar>): ParsedGate {
  const date = cal(monthIndex(m[2]), Number(m[3]))
  const body = /^(.*?)\s*\(([^()]*)\)\.?\s*$/.exec(m[4])
  return {
    n: Number(m[1]),
    date,
    text: (body ? body[1] : m[4]).replace(/\.$/, ''),
    owner: body ? body[2] : '',
  }
}

function finalizeTasks(drafts: Draft[]): ParsedTask[] {
  const seen = new Set<string>()
  const positions = new Map<string, number>()
  return drafts.map((d) => {
    let title = d.title
    let due = d.due
    if (!due) {
      const chip = TITLE_CHIP_RE.exec(title)
      if (chip) {
        due = chip[1]
        title = title.slice(0, chip.index).trim()
      }
    }
    // Same title twice in one week/person: keep both with distinct keys.
    let key = taskKey(d.week, d.person, title)
    for (let i = 2; seen.has(key); i++) key = taskKey(d.week, d.person, `${title}|${i}`)
    seen.add(key)
    const group = `${d.week}|${d.person}`
    const position = positions.get(group) ?? 0
    positions.set(group, position + 1)
    return { key, week: d.week, person: d.person, title, steps: d.steps, due, position }
  })
}
