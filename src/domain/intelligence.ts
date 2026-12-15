import { addDays, addWeeks, format, isBefore, isSameDay, setDay, startOfDay } from 'date-fns'
import {
  levels,
  defaultThresholds,
  type Task,
  type Level,
  type Slot,
  type FixedEvent,
  type Preferences,
} from './model'
export const minute = 60000
const dayMs = 1440 * minute
export function duration(value: number) {
  return value >= 60
    ? Math.floor(value / 60) + 'h' + (value % 60 ? ' ' + (value % 60) + 'm' : '')
    : value + 'm'
}
export function score(task: Task, now = Date.now(), thresholds = defaultThresholds) {
  const days = task.due === null ? Infinity : (task.due - now) / dayMs
  const urgency =
    task.due === null
      ? 10
      : days < 0
        ? 100
        : days <= 1
          ? 90
          : days <= 3
            ? 75
            : days <= 7
              ? 60
              : days <= 14
                ? 40
                : 20
  const value = Math.round(0.65 * urgency + 0.35 * task.importance)
  const level: Level =
    task.manual ||
    (value >= thresholds.urgent
      ? 'urgent'
      : value >= thresholds.high
        ? 'high'
        : value >= thresholds.medium
          ? 'medium'
          : 'low')
  const dueReason =
    task.due === null
      ? 'No deadline'
      : days < 0
        ? 'Past deadline'
        : days <= 1
          ? 'Due within 24 hours'
          : 'Due ' + format(task.due, 'EEE, d MMM')
  return {
    value,
    level,
    reason:
      (task.manual ? 'Manual ' + task.manual + ' priority. ' : '') +
      dueReason +
      ' · importance ' +
      task.importance +
      '/100.',
  }
}
export function ranked(tasks: Task[], now = Date.now(), thresholds = defaultThresholds) {
  return tasks
    .filter((t) => t.status !== 'completed')
    .sort((a, b) => {
      const x = score(a, now, thresholds),
        y = score(b, now, thresholds)
      return (
        levels.indexOf(x.level) - levels.indexOf(y.level) ||
        y.value - x.value ||
        (a.due ?? Infinity) - (b.due ?? Infinity) ||
        a.created - b.created ||
        a.id.localeCompare(b.id)
      )
    })
}
const names = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
export function quickParse(raw: string, now = new Date()) {
  const text = raw.trim()
  const dayMatch =
    /\b(?:(upcoming|this|next)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|tomorrow|today)\b/i.exec(
      text,
    )
  const explicit = /\b(\d{4}-\d{2}-\d{2})\b/.exec(text)
  const clock = /\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i.exec(text)
  const time24 = clock ? null : /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(text)
  const estimate = /\b(\d{1,4})\s*(minutes?|mins?|hours?|hrs?)\b/i.exec(text)
  let date: Date | null = null
  if (explicit) {
    const d = new Date(explicit[1] + 'T12:00:00')
    if (Number.isFinite(+d) && format(d, 'yyyy-MM-dd') === explicit[1]) date = d
  } else if (dayMatch) {
    const name = dayMatch[2].toLowerCase()
    if (name === 'today' || name === 'tomorrow') date = addDays(now, name === 'today' ? 0 : 1)
    else {
      date = setDay(now, names.indexOf(name), { weekStartsOn: 1 })
      if (dayMatch[1]?.toLowerCase() === 'next' || isBefore(startOfDay(date), startOfDay(now)))
        date = addWeeks(date, 1)
    }
  }
  if (date) {
    const h = clock
      ? (Number(clock[1]) % 12) + (clock[3].toLowerCase() === 'pm' ? 12 : 0)
      : time24
        ? Number(time24[1])
        : 17
    date.setHours(h, Number(clock?.[2] || time24?.[2] || 0), 0, 0)
  }
  const indices = [
    dayMatch?.index,
    explicit?.index,
    clock?.index,
    time24?.index,
    estimate?.index,
  ].filter((i): i is number => i !== undefined && i > 0)
  const head = indices.length ? text.slice(0, Math.min(...indices)) : text
  const title =
    head
      .replace(/^(?:i (?:have|need|want) to |please (?:remind me to )?|remind me to )/i, '')
      .replace(/\s*(?:[,;–-]|\b(?:by|on|at|due|for|deadline is))\s*$/i, '')
      .trim() || text
  const minutes = estimate ? Number(estimate[1]) * (/^h/i.test(estimate[2]) ? 60 : 1) : 45
  return {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    due: date ? +date : null,
    minutes: Math.max(1, Math.min(10080, minutes)),
    category: /\bassignments?\b/i.test(text)
      ? 'Assignment'
      : /\b(exams?|examination|midterm)\b/i.test(text)
        ? 'Examination'
        : 'Other',
  }
}
export const atTime = (day: string, time: string) => new Date(day + 'T' + time + ':00').getTime()
export const clockText = (t: number) => format(t, 'HH:mm')
export const localInput = (t: number | null) => (t === null ? '' : format(t, "yyyy-MM-dd'T'HH:mm"))
export const dayKey = (t: Date | number) => format(t, 'yyyy-MM-dd')
export const overlap = (a: { start: number; end: number }, b: { start: number; end: number }) =>
  a.start < b.end && b.start < a.end
function freeIntervals(start: number, end: number, blocks: { start: number; end: number }[]) {
  let cursor = start
  const free: { start: number; end: number }[] = []
  for (const block of [...blocks]
    .filter((x) => x.end > start && x.start < end)
    .sort((a, b) => a.start - b.start)) {
    if (block.start > cursor) free.push({ start: cursor, end: Math.min(end, block.start) })
    cursor = Math.max(cursor, block.end)
  }
  if (cursor < end) free.push({ start: cursor, end })
  return free
}
export function workload(demand: number, available: number) {
  const ratio = available ? demand / available : demand ? Infinity : 0
  return {
    ratio,
    label: ratio > 1 ? 'Overloaded' : ratio >= 0.7 ? 'Busy' : 'Balanced',
    excess: Math.max(0, demand - available),
  }
}
type PlannerInput = {
  day: string
  tasks: Task[]
  events: FixedEvent[]
  prefs: Preferences
  now?: number
  preserved?: Slot[]
  otherSlots?: Slot[]
}
export function generate({
  day,
  tasks,
  events,
  prefs,
  now = Date.now(),
  preserved = [],
  otherSlots = [],
}: PlannerInput) {
  const start = Math.max(atTime(day, prefs.start), Math.ceil(now / minute) * minute)
  const end = atTime(day, prefs.end)
  const workday = prefs.days.includes(new Date(day + 'T12:00:00').getDay())
  // Preserve completed sessions and count their minutes against the day's cap.
  const doneMinutes = preserved.reduce((n, s) => n + (s.end - s.start) / minute, 0)
  const free =
    workday && start < end
      ? freeIntervals(start, end, [
          ...events,
          ...preserved.map((s) => ({
            ...s,
            start: s.start - prefs.pause * minute,
            end: s.end + prefs.pause * minute,
          })),
        ])
      : []
  // Count only workable minutes. A required break may continue past a short event.
  let resume = start
  let focusMinutes = 0
  for (const span of free) {
    let cursor = Math.max(span.start, resume)
    while (cursor < span.end && prefs.session > 0 && prefs.pause >= 0) {
      const length = Math.floor(Math.min(prefs.session, (span.end - cursor) / minute))
      if (length < 1) break
      focusMinutes += length
      resume = cursor + (length + prefs.pause) * minute
      cursor = resume
    }
  }
  const available = Math.max(0, Math.min(prefs.cap - doneMinutes, focusMinutes))
  let capacity = available
  const slots: Slot[] = [...preserved]
  const remaining: { task: string; title: string; minutes: number; reason: string }[] = []
  let demand = 0
  for (const t of ranked(tasks, now, prefs.thresholds)) {
    const booked = otherSlots
      .filter((s) => s.task === t.id && s.start >= now && (t.due === null || s.end <= t.due))
      .reduce((n, s) => n + (s.end - s.start) / minute, 0)
    let left = Math.max(0, t.minutes - (t.actual || 0) - booked)
    demand += left
    for (const span of free) {
      while (left > 0 && capacity > 0) {
        const stop = Math.min(span.end, t.due ?? Infinity)
        const n = Math.floor(Math.min(left, prefs.session, capacity, (stop - span.start) / minute))
        if (n < 1) break
        const until = span.start + n * minute
        slots.push({ task: t.id, title: t.title, start: span.start, end: until })
        left -= n
        capacity -= n
        span.start = until + prefs.pause * minute
        // A fixed event can separate intervals. Carry any remaining break into the next interval.
        for (const later of free)
          if (later !== span && later.start >= until && later.start < span.start)
            later.start = span.start
      }
      if (left === 0) break
    }
    if (left)
      remaining.push({
        task: t.id,
        title: t.title,
        minutes: left,
        reason: !workday
          ? 'Outside working days'
          : t.due !== null && t.due <= start
            ? 'Deadline has passed'
            : t.due !== null && t.due < end
              ? 'Insufficient time before deadline'
              : 'Daily capacity or time window reached',
      })
  }
  return {
    slots: slots.sort((a, b) => a.start - b.start),
    remaining,
    available,
    demand,
    load: workload(demand, available),
  }
}
export function validateSlots(
  slots: Slot[],
  tasks: Task[],
  events: FixedEvent[],
  day: string,
  p: Preferences,
  now: number,
  locked: Slot[] = [],
) {
  const distinct = slots.filter(
    (s) => !locked.some((x) => x.task === s.task && x.start === s.start && x.end === s.end),
  )
  for (const s of distinct) {
    const task = tasks.find((t) => t.id === s.task)
    if (!task || task.status === 'completed') return 'The task list changed. Generate a new plan.'
    if (
      !Number.isFinite(s.start) ||
      !Number.isFinite(s.end) ||
      s.end <= s.start ||
      s.start < now ||
      s.start < atTime(day, p.start) ||
      s.end > atTime(day, p.end) ||
      !p.days.includes(new Date(s.start).getDay())
    )
      return 'A session is outside the remaining working hours.'
    if (task.due !== null && s.end > task.due) return 'A session extends beyond its task deadline.'
    if (events.some((e) => overlap(s, e))) return 'A session overlaps a fixed event.'
    if (
      slots.some(
        (other) =>
          other !== s &&
          (overlap(s, other) ||
            (s.start >= other.end && s.start - other.end < p.pause * minute) ||
            (other.start >= s.end && other.start - s.end < p.pause * minute)),
      )
    )
      return 'Move the sessions apart to preserve breaks.'
  }
  if (slots.reduce((n, s) => n + (s.end - s.start) / minute, 0) > p.cap)
    return 'This plan exceeds the daily workload limit.'
  return ''
}
export function dailyCounts(tasks: Task[], now = Date.now()) {
  return {
    today: tasks.filter((t) => t.due !== null && isSameDay(t.due, now)).length,
    completed: tasks.filter((t) => t.status === 'completed').length,
    pending: tasks.filter((t) => t.status !== 'completed').length,
    overdue: tasks.filter((t) => t.status !== 'completed' && t.due !== null && t.due < now).length,
  }
}
