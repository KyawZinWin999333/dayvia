import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, describe, vi, afterEach } from 'vitest'
import { App } from '@/App'
import { parseCapture } from '@/domain/capture'
import { quickParse, score, localInput } from '@/domain/intelligence'
import { newTask } from '@/domain/model'
import { withImportance } from '@/domain/importance'
import { localRepository, prefix } from '@/services/repository'

const base = new Date(2026, 11, 16, 3, 35)
const sentence = 'next week on 24 December i have test'
function mount(path = '/') {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(base)
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}
afterEach(() => vi.useRealTimers())
const taskKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(prefix + 'tasks.'))
const saved = () => JSON.parse(localStorage.getItem(taskKeys()[0])!)
const input = (value: string) =>
  fireEvent.change(screen.getByLabelText('Describe a task'), { target: { value } })
describe('Quick capture', () => {
  it('reads the screenshot sentence in local time without fabricating a subject or a time estimate', () => {
    const result = parseCapture(sentence, base)
    expect(result.error).toBe('')
    expect(result.fields).toMatchObject({ title: 'Test', category: 'Test', minutes: 45 })
    expect(localInput(result.fields.due)).toBe('2026-12-24T17:00')
    expect(result.defaultTime && result.defaultEstimate).toBe(true)
    const task = withImportance({ ...newTask(), ...result.fields, description: sentence })
    expect(task.importance).toBe(80)
    expect(score(task, +base)).toMatchObject({ value: 54, level: 'medium' })
  })
  it.each([
    'on 24 December i have a math test',
    'I have a math test on 24th December',
    'December 24th, 2026, math test',
    'Math test on Thursday 24 Dec 2026',
    'Next week Thursday math test',
    'Math test on Thursday next week',
    '24/12/26 math test',
    'Math test 24/12/2026',
    'Math test on 24-12-2026',
    'Math test on 24-Dec-2026',
    'Math test on 2026-12-24',
    'Math test due on the 24th of December',
    'Math test next week on the 24th',
    'Math test in 8 days',
  ])('preserves the subject and deadline for %s', (raw) => {
    const p = parseCapture(raw, base)
    expect(p.error).toBe('')
    expect(p.fields.title).toBe('Math test')
    expect(localInput(p.fields.due)).toBe('2026-12-24T17:00')
  })
  it.each([
    ['1 January I have an exam at 9 am', 'Exam', '2027-01-01T09:00', 45],
    ['tomorrow, finish research at 14:30 for 1h30m', 'Finish research', '2026-12-17T14:30', 90],
    ['This Friday at 9 a.m. I have a quiz for two hours', 'Quiz', '2026-12-18T09:00', 120],
    ['Next Friday 3.30pm, meet with John', 'Meet with John', '2026-12-25T15:30', 45],
    ['Study tomorrow for ML at noon for 1.5 hours', 'Study for ML', '2026-12-17T12:00', 90],
    ['Day after tomorrow, review notes at midnight', 'Review notes', '2026-12-18T00:00', 45],
    ['Call tutor in 1 hour 30 minutes', 'Call tutor', '2026-12-16T05:05', 45],
    ['Read notes 29 Feb 2028 for 30 minutes', 'Read notes', '2028-02-29T17:00', 30],
    [
      'Tomorrow at 1pm finish my ML assignment, 1 hour and 15 minutes',
      'Finish my ML assignment',
      '2026-12-17T13:00',
      75,
    ],
    ['Next Monday at 10:00, group meeting', 'Group meeting', '2026-12-21T10:00', 45],
  ])('separates deadlines, subjects and estimates for %s', (raw, title, date, minutes) => {
    const p = parseCapture(raw, base)
    expect(p.error).toBe('')
    expect(p.fields).toMatchObject({ title, minutes })
    expect(localInput(p.fields.due)).toBe(date)
  })
  it.each([
    'Read next week',
    'Exam next week on 17 December',
    'Test Friday 24 December',
    'Exam on 31 February',
    'Test 29 Feb 2027',
    'Report tomorrow 25:00',
    'Meeting tomorrow at 9',
    'Test at 2pm',
    'Review tomorrow at 12:99 pm',
    'Call tomorrow at 13 pm',
    'Test 24 December or 26 December',
    'Test tomorrow for 0 minutes',
    'Prepare for quiz on Monday and Wednesday',
    'Test tomorrow 2pm to 4pm',
    'next week on 24 December',
    'Test 24/13/26',
    'Test tomorrow morning',
    'Test high priority low priority',
  ])('asks for correction before saving %s', (raw) => {
    expect(parseCapture(raw, base).error).not.toBe('')
    expect(quickParse(raw, base).due).toBeNull()
  })
  it('preserves non-date details and keeps priorities separate from importance', () => {
    expect(quickParse('Buy 2-3 books', base)).toMatchObject({ title: 'Buy 2-3 books', due: null })
    expect(quickParse('Test the login page tomorrow', base).category).toBe('Other')
    expect(quickParse('Blood test tomorrow', base).category).toBe('Other')
    expect(quickParse('Read notes high priority', base)).toMatchObject({
      manual: 'high',
      title: 'Read notes',
    })
    expect(quickParse('Email May about the paper', base).title).toBe('Email May about the paper')
  })
  it('previews before adding once, retaining the original description and the shown deadline', async () => {
    mount()
    input(sentence)
    const region = within(screen.getByLabelText('Task preview'))
    expect(region.getByText(/Thu, 24 Dec 2026/)).toBeVisible()
    expect(region.getByText('High importance · 80/100')).toBeVisible()
    expect(region.getByText('Default time')).toBeVisible()
    expect(taskKeys()).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Add task' }))
    expect(await screen.findByText('Added Test')).toBeVisible()
    expect(taskKeys()).toHaveLength(1)
    expect(saved()).toMatchObject({
      title: 'Test',
      category: 'Test',
      description: sentence,
      importance: 80,
      due: +new Date(2026, 11, 24, 17),
    })
  })
  it('blocks a contradictory date and lets the user set details manually', async () => {
    mount()
    input('Math test tomorrow on 24 December')
    expect(screen.getByRole('button', { name: 'Add task' })).toBeDisabled()
    expect(taskKeys()).toHaveLength(0)
    fireEvent.click(screen.getByText('Edit details'))
    const editor = within(screen.getByRole('dialog'))
    expect(editor.getByLabelText('Deadline')).toHaveValue('')
    fireEvent.change(editor.getByLabelText('Deadline'), { target: { value: '2026-12-24T10:00' } })
    fireEvent.click(editor.getByRole('button', { name: 'Add task' }))
    expect(await screen.findByText('Added Math test')).toBeVisible()
    expect(taskKeys()).toHaveLength(1)
    expect(localInput(saved().due)).toBe('2026-12-24T10:00')
  })
  it('offers an opt-in correction to the original record and keeps existing overrides', async () => {
    const original = {
      ...newTask(),
      created: +base,
      title: sentence,
      description: sentence,
      due: +new Date(2026, 11, 17, 17),
      manual: 'high' as const,
      minutes: 75,
    }
    await localRepository.put('tasks', original)
    mount('/tasks')
    fireEvent.click(screen.getByRole('button', { name: new RegExp('^' + sentence, 'i') }))
    fireEvent.click(screen.getByText('Use suggested details'))
    expect(screen.getByLabelText('Deadline')).toHaveValue('2026-12-24T17:00')
    expect(saved().due).toBe(original.due)
    fireEvent.click(screen.getByText('Save changes'))
    expect(await screen.findByText('Task updated')).toBeVisible()
    expect(taskKeys()).toHaveLength(1)
    expect(saved()).toMatchObject({
      id: original.id,
      title: 'Test',
      category: 'Test',
      description: sentence,
      minutes: 75,
      manual: 'high',
    })
  })
})
it('handles dotted calendar dates and keeps ordinary ordinal titles intact', () => {
  expect(quickParse('Submit 1st draft', base)).toMatchObject({
    title: 'Submit 1st draft',
    due: null,
  })
  expect(localInput(quickParse('Quiz 24.12.2026 at 09:15', base).due)).toBe('2026-12-24T09:15')
  expect(parseCapture('Test due December', base).error).toContain('day')
})
