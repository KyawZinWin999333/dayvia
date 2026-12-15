import { addDays, addMinutes, format, isSameDay, startOfDay, startOfWeek } from 'date-fns'
import type { Task, Level } from './model'

type Fields = Pick<Task, 'title' | 'due' | 'minutes' | 'category' | 'manual'>
export type Capture = {
  fields: Fields
  error: string
  notes: string[]
  defaultTime: boolean
  defaultEstimate: boolean
}

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const weekdays = 'sun mon tue wed thu fri sat'.split(' ')
const month =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const ordinal = '(\\d{1,2})(?:st|nd|rd|th)?'
const year = '(?:(?:,?\\s+|-)(\\d{4}))?'
const dateFirst = new RegExp(
  '\\b' + ordinal + '(?:\\s+(?:of\\s+)?|-)' + month + '\\.?' + year + '\\b',
  'gi',
)
const monthFirst = new RegExp('\\b' + month + '\\.?\\s+(?:the\\s+)?' + ordinal + year + '\\b', 'gi')
const weekday =
  /\b(?:(next|this|upcoming|coming)\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?|r)?|fri(?:day)?|sat(?:urday)?)\b/gi
const weeks = /\b(this|next)\s+week\b/gi
const namedDay = /\b(day after tomorrow|today|tonight|tomorrow|tmr|tmrw)\b/gi
const numeric =
  /\b(?:(\d{4})[-/](\d{1,2})[-/](\d{1,2})|(?<!:)(\d{1,2})(?:[/]|-(?=\d{1,2}-\d{2}))(\d{1,2})(?:[/-](\d{4}|\d{2}))?)\b/g
const hours =
  /\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)(?:\s*(?:and\s+)?(\d+)\s*(?:minutes?|mins?|m))?\b/gi
const mins = /\b(\d+)\s*(?:minutes?|mins?|m)\b/gi
const clock =
  /\b(?:(\d{1,2})(?:[:.](\d{1,2}))?\s*([ap])\.?m\.?|([0-9]{1,2}):(\d{1,2})|(noon|midnight|midday))(?=\W|$)/gi
const wordNumbers: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  a: 1,
  an: 1,
}

function categoryFor(title: string) {
  if (/\b(exams?|examinations?|mid[- ]?terms?|final assessment|finals)\b/i.test(title))
    return 'Examination'
  if (/\b(assignments?|coursework|homework)\b/i.test(title)) return 'Assignment'
  // Keep software testing and medical appointments separate from graded tests.
  if (
    /\b(quizzes|quiz|class test|unit assessment)\b/i.test(title) ||
    (/\btests?\b/i.test(title) &&
      !/^test\s+(?:the|my|our|a|an|this|that|new|login|app|code|api|dayvia|software)\b|\b(?:unit|integration|blood|covid|pregnancy|medical|smoke|regression) tests?\b|\btest (?:cases?|suite|results?|drive)\b/i.test(
        title,
      ))
  )
    return 'Test'
  if (/\b(meetings?|meet|appointments?|interviews?)\b/i.test(title)) return 'Meeting'
  if (/\b(projects?|fyp)\b/i.test(title)) return 'Project'
  return 'Other'
}

function cleanTitle(value: string) {
  const text = value
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:.!?–—-]+|[\s,;:.!?–—-]+$/g, '')
    .replace(/^(?:please\s+)?(?:remind me to |add (?:a )?task(?: to)?[: ]+|please )/i, '')
    .replace(/^(?:i|we) (?:(?:have|need|want|got|would like) to |must |will (?!have ))/i, '')
    .replace(/^(?:(?:i|we) (?:have|got|will have)|i['’]ve got|there['’]s) (?:an? |my |our )?/i, '')
    .replace(/^(?:my |our )?(.+?) (?:is|will be) (?:due|scheduled)$/i, '$1')
    .replace(
      /\s+(?:is|will be|is scheduled|due|deadline is|deadline|takes?|taking|estimated time|estimate|for|by|on|at)$/i,
      '',
    )
    .replace(/\s+([,;:])/g, '$1')
    .trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Use local calendar arithmetic, never UTC date-string parsing. Extract each
// expression in place so that a date at the start doesn't swallow the subject.
export function parseCapture(raw: string, now = new Date()): Capture {
  const today = startOfDay(now)
  let rest = raw.trim().replace(/\s+/g, ' ')
  let error = ''
  const notes: string[] = []
  const problem = (message: string) => {
    error ||= message
  }
  // Private marker separates removed phrases from the task's own prepositions.
  const blank = ' \uE000 '
  function extract(pattern: RegExp, consume: (m: RegExpMatchArray) => void) {
    const matches = [...rest.matchAll(pattern)]
    for (const match of matches) consume(match)
    rest = rest.replace(pattern, blank)
  }
  const explicit: Date[] = []
  const monthNumber = (s: string) => months.indexOf(s.slice(0, 3).toLowerCase()) + 1
  function calendar(d: number, m: number, y?: string) {
    let full = y ? (y.length === 2 ? 2000 + Number(y) : Number(y)) : today.getFullYear()
    if (!y && (m < today.getMonth() + 1 || (m === today.getMonth() + 1 && d < today.getDate())))
      full++
    const date = new Date(full, m - 1, d)
    if (!y && d === 29 && m === 2 && date.getMonth() !== 1) {
      problem('Specify a leap year for 29 February.')
      return
    }
    if (full < 1000 || full > 9999 || date.getMonth() !== m - 1 || date.getDate() !== d) {
      problem('That date is invalid. Check the day, month and year.')
      return
    }
    if (!y && full !== today.getFullYear()) notes.push('Using the next occurrence in ' + full + '.')
    explicit.push(date)
  }
  extract(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g, (m) => calendar(+m[1], +m[2], m[3]))
  extract(numeric, (m) => {
    if (m[1]) calendar(+m[3], +m[2], m[1])
    else {
      calendar(+m[4], +m[5], m[6])
      if (+m[4] <= 12 && m[4] !== m[5]) notes.push('Reading the numeric date as day/month.')
    }
  })
  extract(dateFirst, (m) => calendar(+m[1], monthNumber(m[2]), m[3]))
  extract(monthFirst, (m) => calendar(+m[2], monthNumber(m[1]), m[3]))
  extract(/\b(?:on |by |due |the )(\d{1,2})(?:st|nd|rd|th)\b/gi, (m) => {
    const day = Number(m[1])
    const next = new Date(
      today.getFullYear(),
      today.getMonth() + (day < today.getDate() ? 1 : 0),
      1,
    )
    calendar(day, next.getMonth() + 1, String(next.getFullYear()))
    notes.push('Using the next ' + m[0].split(' ').pop() + '.')
  })
  if (explicit.some((d) => !isSameDay(d, explicit[0])))
    problem('I found different dates. Keep one deadline or set it in Edit details.')
  const weekStart = (date: Date) => startOfWeek(date, { weekStartsOn: 1 })
  const relative: Date[] = []
  let week: Date | undefined
  extract(weeks, (m) => {
    const start = addDays(weekStart(today), m[1].toLowerCase() === 'next' ? 7 : 0)
    if (week && !isSameDay(week, start)) problem('Choose one week for this task.')
    week = start
  })
  let evening = false
  extract(namedDay, (m) => {
    const token = m[1].toLowerCase()
    evening = token === 'tonight'
    relative.push(
      addDays(today, token === 'today' || evening ? 0 : token === 'day after tomorrow' ? 2 : 1),
    )
  })
  let offsetTime: Date | undefined
  rest = rest.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|a|an)\s+(?=hours?\b|minutes?\b|days?\b|weeks?\b)/gi,
    (_, s: string) => wordNumbers[s.toLowerCase()] + ' ',
  )
  extract(
    /\bin (\d+)\s*(days?|weeks?|hours?|hrs?|h|minutes?|mins?|m)(?:\s*(?:and\s+)?(\d+)\s*(?:minutes?|mins?|m))?\b/gi,
    (m) => {
      const n = Number(m[1]),
        unit = m[2][0].toLowerCase()
      if (!n || n > 10080 || Number(m[3] || 0) > 10080) {
        problem('Check how far away the deadline is.')
        return
      }
      if (m[3] && unit !== 'h') problem('Please use one deadline and a separate estimate.')
      if (unit === 'd' || unit === 'w') relative.push(addDays(today, n * (unit === 'w' ? 7 : 1)))
      else {
        if (offsetTime) problem('Please give one relative deadline.')
        offsetTime = addMinutes(now, n * (unit === 'h' ? 60 : 1) + Number(m[3] || 0))
        relative.push(startOfDay(offsetTime))
      }
    },
  )
  const days: number[] = []
  extract(weekday, (m) => {
    const idx = weekdays.indexOf(m[2].slice(0, 3).toLowerCase())
    days.push(idx)
    const qualifier = m[1]?.toLowerCase()
    if (explicit.length && !qualifier && !week) return
    if (week || qualifier === 'next' || qualifier === 'this') {
      const base = week || addDays(weekStart(today), qualifier === 'next' ? 7 : 0)
      relative.push(addDays(base, (idx + 6) % 7))
    } else relative.push(addDays(today, (idx - today.getDay() + 7) % 7))
  })
  const date = explicit[0] ?? relative[0]
  if (
    date &&
    ((week && !isSameDay(weekStart(date), week)) ||
      days.some((d) => d !== date.getDay()) ||
      relative.some((d) => !isSameDay(d, date)))
  ) {
    problem(
      'The dates disagree. Check ' +
        format(date, 'EEEE, d MMMM yyyy') +
        ' or choose the deadline in Edit details.',
    )
  }
  if (week && !date) problem('Which day? Add a weekday or a date, such as “next week on Thursday”.')
  if (
    /\b(?:next month|next weekend|this weekend|end of (?:the )?week|yesterday|in a few days)\b/i.test(
      rest,
    )
  )
    problem('Please specify a day for the deadline or use Edit details.')

  const times: number[] = []
  if (offsetTime) times.push(offsetTime.getHours() * 60 + offsetTime.getMinutes())
  rest = rest.replace(/\b(at|by) (\d{1,2})\.(\d{2})\b(?!\s*[ap]\.?m)/gi, '$1 $2:$3')
  extract(clock, (m) => {
    if (m[6]) {
      times.push(m[6].toLowerCase() === 'midnight' ? 0 : 720)
      return
    }
    const h = Number(m[1] || m[4]),
      minute = Number(m[2] || m[5] || 0)
    if ((m[3] ? h === 0 || h > 12 : h > 23) || minute > 59 || (m[2] || m[5] || '00').length !== 2) {
      problem('Check the time. Try 1:30 pm or 13:30.')
      return
    }
    times.push((m[3] ? (h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0) : h) * 60 + minute)
  })
  if (times.length > 1 || /\b\d{1,2}(?::\d{2})?\s*[-–]\s*\uE000/.test(rest))
    problem('Choose a single deadline time. Use a duration like “90 minutes” for the estimate.')
  const estimates: number[] = []
  extract(hours, (m) => estimates.push(Number(m[1]) * 60 + Number(m[2] || 0)))
  extract(mins, (m) => estimates.push(Number(m[1])))
  if (estimates.length > 1) problem('Use one time estimate, for example “1 hour 30 minutes”.')
  const minutes = estimates[0] ?? 45
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080)
    problem('Use a duration from 1 to 10,080 whole minutes.')
  if (/\b(?:at|by)\s+\d{1,4}\b/i.test(rest))
    problem('Please include am or pm, or use a time like 14:00.')
  if (times.length && !date) problem('Add a day for this time, such as “today” or “tomorrow”.')
  if (evening && !times.length) problem('What time tonight? Add a time like 8 pm.')
  if (/\b(?:morning|afternoon|evening|night)\b/i.test(rest) && date && !times.length)
    problem('What time? Enter a specific time like 9 am or 14:30.')
  if (/\b(?:on|due|deadline)\s+(?:is\s+)?\d{1,2}\b/i.test(rest))
    problem('Please give a full date, for example “24 December”.')
  const defaultTime = !!date && !times.length
  let due: number | null = null
  if (date) {
    const t = times[0] ?? 17 * 60
    const value = new Date(date)
    value.setHours(Math.floor(t / 60), t % 60, 0, 0)
    due = +value
    if (due < +now) notes.push('This deadline has already passed.')
  }
  let manual: Level | '' = ''
  extract(
    /\b(?:(urgent|high|medium|low)[ -]+priority|priority\s*[:=]?\s*(urgent|high|medium|low))\b/gi,
    (m) => {
      const level = (m[1] || m[2]).toLowerCase() as Level
      if (manual && level !== manual) problem('Choose one priority level.')
      manual = level
    },
  )
  if (new RegExp('\\b(?:on|by|due)\\s+' + month + '\\b', 'i').test(rest))
    problem('Which day of the month? Add a day or set the deadline in Edit details.')
  const title = cleanTitle(
    rest
      .replace(
        /(?:\b(?:on|by|at|for|before|due|deadline|is due|scheduled for|deadline is|estimated time|estimate|takes?|taking|about|around|the|upcoming)\b(?:\s*[:=])?\s*)+\uE000/gi,
        ' ',
      )
      .replace(/\uE000/g, ' ')
      .replace(/\s+[,;]\s+/g, ' '),
  )
  if (!title || /^(?:i have|i need to|due|deadline|please|remind me|i have to)$/i.test(title))
    problem('Add a task name, for example “Math test”.')
  if (title.length > 240) problem('Shorten the title to 240 characters.')
  return {
    fields: { title, due, minutes, category: categoryFor(title), manual },
    error,
    notes: [...new Set(notes)],
    defaultTime,
    defaultEstimate: !estimates.length,
  }
}

// Journal imports always open the full editor. Preserve the text and do not
// attach a guessed deadline to an ambiguous journal entry.
export function quickParse(raw: string, now = new Date()): Fields {
  const { fields, error } = parseCapture(raw, now)
  return error ? { ...fields, title: fields.title || raw.trim(), due: null, minutes: 45 } : fields
}
