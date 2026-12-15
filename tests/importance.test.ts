import { expect, it } from 'vitest'
import { newTask } from '@/domain/model'
import { quickParse, score, generate, dayKey, overlap } from '@/domain/intelligence'
import { suggestImportance, withImportance } from '@/domain/importance'
import { sampleData } from '@/services/sample'
import { addDays } from 'date-fns'

it('separates importance cues from deadline urgency and respects manual settings', () => {
  const now = new Date(2026, 11, 15, 9)
  const analyze = (text: string) =>
    withImportance({ ...newTask(), ...quickParse(text, now), description: text })
  const urgent = analyze('Study for exam tomorrow at 8 am')
  const later = analyze('Study for exam by 2027-02-01')
  expect(urgent.importance).toBe(90)
  expect(later.importance).toBe(90)
  expect(score(urgent, +now).value).toBeGreaterThan(score(later, +now).value)
  expect(analyze('Optional exam practice').importance).toBe(25)
  expect(analyze('Submit assignment, not optional').importance).toBe(80)
  expect(analyze('Organize example files').importance).toBe(50)
  expect(
    suggestImportance({ ...urgent, title: 'This blocks the team', description: '' }).value,
  ).toBe(95)
  expect(withImportance({ ...urgent, importanceMode: undefined, importance: 74 }).importance).toBe(
    74,
  )
  expect(withImportance({ ...urgent, importanceMode: 'manual', importance: 35 }).importance).toBe(
    35,
  )
  expect(score({ ...later, manual: 'urgent' }, +now).level).toBe('urgent')
})
it('offers a useful sample plan on any weekday and works around the sample class', () => {
  for (let day = 14; day < 21; day++) {
    const now = +new Date(2026, 11, day, 23, 58)
    const data = sampleData(now)
    const plan = generate({
      tasks: data.tasks,
      day: dayKey(addDays(now, 1)),
      events: data.events,
      prefs: data.preferences[0],
      now,
    })
    expect(plan.slots.some((s) => s.task === 'assignment')).toBe(true)
    expect(plan.slots.some((s) => overlap(s, data.events[0]))).toBe(false)
    expect(plan.slots.some((s) => s.task === 'dataset')).toBe(false)
  }
})
