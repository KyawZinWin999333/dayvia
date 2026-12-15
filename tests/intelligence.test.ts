import { describe, expect, it } from 'vitest'
import { newTask, defaults, type Task, type Slot } from '@/domain/model'
import {
  quickParse,
  dayKey,
  atTime,
  minute,
  score,
  ranked,
  generate,
  validateSlots,
  workload,
  dailyCounts,
} from '@/domain/intelligence'
const day = '2026-12-14',
  time = (h: string) => atTime(day, h),
  now = time('08:00')
const task = (values: Partial<Task> = {}): Task => ({
  ...newTask(),
  id: 'ml',
  title: 'ML assignment',
  minutes: 120,
  importance: 80,
  ...values,
})
const prefs = { ...defaults, start: '09:00', end: '13:00', cap: 180, session: 45, pause: 10 }
describe('capture and ranking', () => {
  it('recognizes the exact milestone 1 sentence in local time', () => {
    const result = quickParse(
      'i have to finish ML assignment on upcoming friday, deadline is 1:00 pm',
      new Date(now),
    )
    expect(result.title).toBe('Finish ML assignment')
    expect(result.due).toBe(atTime('2026-12-18', '13:00'))
    expect(result.category).toBe('Assignment')
  })
  it('parses duration and midnight/noon, rejects impossible dates', () => {
    expect(quickParse('Write report tomorrow at 12 am, 2 hours', new Date(now))).toMatchObject({
      due: atTime('2026-12-15', '00:00'),
      minutes: 120,
    })
    expect(quickParse('Call 2027-01-01 at 12 pm', new Date(now)).due).toBe(
      atTime('2027-01-01', '12:00'),
    )
    expect(quickParse('Prepare notes 2026-02-30', new Date(now)).due).toBeNull()
    expect(quickParse('Read notes', new Date(now)).due).toBeNull()
  })
  it('scores overdue and near-deadline work and honors manual priority and thresholds', () => {
    expect(score(task({ due: now - 1, importance: 100 }), now)).toMatchObject({
      value: 100,
      level: 'urgent',
    })
    expect(score(task({ due: now + 86400000, importance: 100 }), now).value).toBe(94)
    const low = task({ manual: 'low', due: now })
    expect(score(low, now).level).toBe('low')
    expect(
      ranked(
        [low, task({ id: 'manual', manual: 'urgent' }), task({ id: 'done', status: 'completed' })],
        now,
      )[0].id,
    ).toBe('manual')
    expect(
      score(task({ due: null, importance: 100 }), now, { urgent: 40, high: 30, medium: 20 }).level,
    ).toBe('urgent')
  })
})
describe('planner invariants', () => {
  it('splits long tasks around meetings with breaks and no overlap', () => {
    const events = [{ id: 'class', title: 'Class', start: time('09:45'), end: time('10:30') }]
    const plan = generate({ day, prefs, tasks: [task()], events, now })
    expect(plan.slots.map((s) => [s.start, s.end])).toEqual([
      [time('09:00'), time('09:45')],
      [time('10:30'), time('11:15')],
      [time('11:25'), time('11:55')],
    ])
    expect(validateSlots(plan.slots, [task()], events, day, prefs, now)).toBe('')
  })
  it('reports partial work, overdue tasks and zero capacity', () => {
    const r = generate({ day, prefs, tasks: [task({ due: time('09:15') })], events: [], now })
    expect(r.remaining[0].minutes).toBe(105)
    expect(r.slots[0].end).toBe(time('09:15'))
    expect(
      generate({ day, prefs, tasks: [task({ due: time('07:00') })], events: [], now }).slots,
    ).toHaveLength(0)
    expect(workload(300, 200)).toMatchObject({ label: 'Overloaded', excess: 100 })
    expect(workload(70, 100).label).toBe('Busy')
    expect(workload(0, 0).ratio).toBe(0)
  })
  it('does not allocate on a day off, after closing, or beyond the cap', () => {
    expect(
      generate({ day, prefs: { ...prefs, days: [] }, tasks: [task()], events: [], now }).available,
    ).toBe(0)
    expect(
      generate({ day, prefs, tasks: [task()], events: [], now: time('14:00') }).slots,
    ).toHaveLength(0)
    expect(
      generate({ day, prefs: { ...prefs, cap: 45 }, tasks: [task()], events: [], now }).remaining[0]
        .minutes,
    ).toBe(75)
  })
  it('recovers only remaining work, preserves finished blocks, reserves work already planned on other dates', () => {
    const locked: Slot = {
      task: 'done',
      title: 'Finished',
      start: time('09:00'),
      end: time('09:45'),
    }
    const tomorrow: Slot = {
      task: 'ml',
      title: 'ML',
      start: atTime('2026-12-15', '10:00'),
      end: atTime('2026-12-15', '10:30'),
    }
    const tasks = [task({ actual: 15 }), task({ id: 'done', status: 'completed' })]
    const r = generate({
      day,
      prefs,
      tasks,
      events: [],
      now: time('10:15'),
      preserved: [locked],
      otherSlots: [tomorrow],
    })
    expect(r.slots[0]).toEqual(locked)
    expect(r.demand).toBe(75)
    expect(r.slots[1].start).toBe(time('10:15'))
    expect(r.slots.every((s) => dayKey(s.start) === day)).toBe(true)
  })
  it('rejects invalid manual times, conflicts, short breaks and late work', () => {
    const t = task({ due: time('11:00') })
    const s = { task: 'ml', title: t.title, start: time('09:00'), end: time('09:45') }
    expect(
      validateSlots(
        [s],
        [t],
        [{ id: 'e', title: 'Class', start: s.start, end: s.end }],
        day,
        prefs,
        now,
      ),
    ).toMatch(/fixed/)
    expect(
      validateSlots(
        [s, { ...s, start: s.end + minute, end: time('10:15') }],
        [t],
        [],
        day,
        prefs,
        now,
      ),
    ).toMatch(/break/)
    expect(validateSlots([{ ...s, end: time('11:01') }], [t], [], day, prefs, now)).toMatch(
      /deadline/,
    )
  })
  it('calculates actual dashboard counts', () => {
    expect(
      dailyCounts(
        [task({ due: now - 1 }), task({ id: 'b', status: 'completed', due: now, completed: now })],
        now,
      ),
    ).toEqual({ today: 2, completed: 1, pending: 1, overdue: 1 })
  })
})

it('excludes mandatory breaks from focus capacity and checks both sides of a locked session', () => {
  const result = generate({
    day,
    tasks: [task({ minutes: 120 })],
    events: [],
    now,
    prefs: { ...prefs, session: 50, pause: 10, start: '09:00', end: '11:00', cap: 120 },
  })
  expect(result.available).toBe(100)
  expect(result.load.excess).toBe(20)
  const locked = { task: 'locked', title: 'Recorded', start: time('10:00'), end: time('10:30') }
  const before = { task: 'ml', title: 'ML', start: time('09:20'), end: time('09:59') }
  expect(
    validateSlots([before, locked], [task()], [], day, { ...prefs, pause: 10 }, now, [locked]),
  ).toMatch(/break/)
})
