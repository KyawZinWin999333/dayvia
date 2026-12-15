import { render, screen, within, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { App } from '@/App'
import { prefix, localRepository } from '@/services/repository'
import { defaults, newTask } from '@/domain/model'
import { addDays, format } from 'date-fns'
const mount = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
it('adds one task from a sentence, confirms its analysis and persists it; supports edit, complete, reopen and delete', async () => {
  const u = userEvent.setup()
  const app = mount()
  await u.type(
    screen.getByRole('textbox', { name: 'Describe a task' }),
    'Finish ML assignment by Friday at 1 pm, 90 minutes',
  )
  await u.click(screen.getByRole('button', { name: 'Add task' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  const receipt = await screen.findByText('Added Finish ML assignment')
  expect(receipt).toBeVisible()
  await u.click(screen.getByRole('button', { name: 'Edit task' }))
  const form = screen.getByRole('dialog')
  expect(within(form).getByLabelText('Task title')).toHaveValue('Finish ML assignment')
  expect((within(form).getByLabelText('Deadline') as HTMLInputElement).value).toMatch(/T13:00$/)
  expect(within(form).getByLabelText('Estimate (minutes)')).toHaveValue(90)
  expect(within(form).getByText('High importance · 80/100')).toBeVisible()
  expect(Object.keys(localStorage).filter((k) => k.startsWith(prefix + 'tasks.'))).toHaveLength(1)
  app.unmount()
  mount('/tasks')
  await u.click(screen.getByRole('button', { name: /^Finish ML assignment/ }))
  const input = screen.getByLabelText('Task title')
  await u.clear(input)
  await u.type(input, 'Review ML results')
  await u.click(screen.getByRole('button', { name: 'Save changes' }))
  await u.click(screen.getByRole('button', { name: 'Complete Review ML results' }))
  await u.selectOptions(screen.getByLabelText('Filter status'), 'all')
  await u.click(screen.getByRole('button', { name: 'Reopen Review ML results' }))
  await u.click(screen.getByRole('button', { name: /^Review ML results/ }))
  await u.click(screen.getByRole('button', { name: 'Delete task' }))
  await u.click(screen.getByRole('button', { name: 'Confirm delete' }))
  expect(screen.getByText('Your task list is empty')).toBeVisible()
})
it('preserves old focus entries and resolves relative dates from their original day', async () => {
  const u = userEvent.setup()
  localStorage.setItem('dayvia.focus.v1.2026-12-14', 'Finish ML assignment by Friday at 1 pm')
  mount('/notes')
  await u.click(screen.getByRole('button', { name: 'Turn into task' }))
  expect(screen.getByLabelText('Deadline')).toHaveValue('2026-12-18T13:00')
  expect(localStorage.getItem('dayvia.focus.v1.2026-12-14')).toMatch(/ML assignment/)
})
it('requires acceptance, persists a plan and keeps a discarded recovery draft from replacing it', async () => {
  const u = userEvent.setup(),
    day = format(addDays(new Date(), 2), 'yyyy-MM-dd')
  await localRepository.put('preferences', { ...defaults, days: [0, 1, 2, 3, 4, 5, 6] })
  await localRepository.put('tasks', { ...newTask(), title: 'Finish report', minutes: 60 })
  mount('/planner')
  fireEvent.change(screen.getByLabelText('Planning date'), { target: { value: day } })
  await u.click(screen.getByRole('button', { name: 'Generate plan' }))
  expect(localStorage.getItem(prefix + 'plans.' + day)).toBeNull()
  await u.click(screen.getByRole('button', { name: 'Accept & save plan' }))
  const saved = localStorage.getItem(prefix + 'plans.' + day)
  expect(saved).toContain('Finish report')
  await u.click(screen.getByRole('button', { name: 'Replan my day' }))
  await u.click(screen.getByRole('button', { name: 'Discard draft' }))
  expect(localStorage.getItem(prefix + 'plans.' + day)).toBe(saved)
})
it('retains local appearance and shows storage errors', async () => {
  const u = userEvent.setup()
  mount('/settings')
  await u.click(screen.getByRole('button', { name: 'Dark' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('Storage quota exceeded')
  })
  try {
    await u.click(screen.getByRole('button', { name: 'Save preferences' }))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Storage quota exceeded'),
    )
  } finally {
    spy.mockRestore()
  }
})

it('accepts empty minute drafts and saves normalized, bounded numbers', async () => {
  const u = userEvent.setup()
  const app = mount('/settings')
  const daily = screen.getByLabelText('Daily maximum (minutes)')
  const session = screen.getByLabelText('Focus session (minutes)')
  const pause = screen.getByLabelText('Break (minutes)')
  await u.clear(daily)
  expect(daily).toHaveValue('')
  await u.click(screen.getByRole('button', { name: 'Save preferences' }))
  expect(localStorage.getItem(prefix + 'preferences.main')).toBeNull()
  await u.type(daily, '0200')
  await u.clear(pause)
  await u.type(pause, '010')
  expect(daily).toHaveValue('200')
  expect(pause).toHaveValue('10')
  await u.clear(session)
  await u.type(session, '4')
  await u.click(screen.getByRole('button', { name: 'Save preferences' }))
  expect(screen.getByRole('alert')).toHaveTextContent('5 to 240')
  await u.clear(session)
  await u.type(session, '50')
  await u.clear(pause)
  await u.type(pause, '0')
  await u.click(screen.getByRole('button', { name: 'Save preferences' }))
  expect(JSON.parse(localStorage.getItem(prefix + 'preferences.main')!)).toMatchObject({
    cap: 200,
    session: 50,
    pause: 0,
  })
  app.unmount()
  mount('/settings')
  expect(screen.getByLabelText('Break (minutes)')).toHaveValue('0')
})

it('keeps sample changes apart from personal records and starts fresh on re-entry', async () => {
  const u = userEvent.setup()
  const original = { ...newTask(), title: 'Personal reminder' }
  await localRepository.put('tasks', original)
  mount()
  await u.click(screen.getByRole('button', { name: 'Try sample data' }))
  expect(screen.queryByText(original.title)).toBeNull()
  await u.click(screen.getByRole('button', { name: /^Complete Submit ML assignment$/ }))
  await u.click(screen.getByRole('button', { name: 'Quick Add' }))
  const dialog = screen.getByRole('dialog')
  await u.type(
    within(dialog).getByLabelText('Describe a task'),
    'Practice task tomorrow, 30 minutes',
  )
  await u.click(within(dialog).getByRole('button', { name: 'Add task' }))
  expect(within(dialog).getByText('Added Practice task')).toBeVisible()
  await u.click(within(dialog).getByRole('button', { name: 'Close dialog' }))
  await u.click(screen.getByRole('button', { name: 'Back to my workspace' }))
  expect(screen.getByText(original.title)).toBeVisible()
  expect(screen.queryByText('Practice task')).toBeNull()
  expect(Object.keys(localStorage)).toEqual([prefix + 'tasks.' + original.id])
  await u.click(screen.getByRole('button', { name: 'Try sample data' }))
  expect(screen.getByRole('button', { name: 'Complete Submit ML assignment' })).toBeVisible()
  expect(screen.queryByText('Practice task')).toBeNull()
})
it('keeps an unsaved sentence available to retry after a write error', async () => {
  const u = userEvent.setup()
  mount()
  const field = screen.getByLabelText('Describe a task')
  await u.type(field, 'Call tutor tomorrow')
  vi.spyOn(localRepository, 'put').mockRejectedValueOnce(new Error('Could not save this task'))
  try {
    await u.click(screen.getByRole('button', { name: 'Add task' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save this task')
    expect(field).toHaveValue('Call tutor tomorrow')
    await u.click(screen.getByRole('button', { name: 'Add task' }))
    expect(screen.getByText('Added Call tutor')).toBeVisible()
    expect(field).toHaveValue('')
  } finally {
    vi.restoreAllMocks()
  }
})

it('moves a project into Completed only after all tasks and milestones are done', async () => {
  const u = userEvent.setup()
  await localRepository.put('projects', {
    id: 'p',
    title: 'Coursework',
    description: '',
    start: '2026-12-14',
    archived: false,
    due: null,
    milestones: [{ id: 'm', title: 'Draft', done: true, due: Date.now() }],
  })
  await localRepository.put('tasks', { ...newTask(), title: 'Publish report', project: 'p' })
  mount('/projects')
  await u.click(screen.getByRole('button', { name: 'Complete Publish report' }))
  await u.click(screen.getByRole('button', { name: 'Completed' }))
  expect(screen.getByText('Coursework')).toBeVisible()
  await u.click(screen.getByRole('button', { name: 'Reopen Publish report' }))
  expect(screen.getByText('No completed projects')).toBeVisible()
})
it('applies workspace thresholds to existing automatic priorities', async () => {
  const u = userEvent.setup()
  await localRepository.put('tasks', { ...newTask(), title: 'Read article', importance: 50 })
  await localRepository.put('preferences', {
    ...defaults,
    thresholds: { medium: 10, high: 20, urgent: 30 },
  })
  mount('/tasks')
  expect(screen.getByText('high', { selector: 'span' })).toBeVisible()
  await u.selectOptions(screen.getByLabelText('Filter priority'), 'high')
  expect(screen.getByText('Read article')).toBeVisible()
})

it('only sends a desktop reminder after permission and deduplicates on re-entry', async () => {
  const notify = vi.fn()
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal(
    'Notification',
    Object.assign(notify, { permission: 'granted', requestPermission: async () => 'granted' }),
  )
  try {
    const u = userEvent.setup()
    await localRepository.put('tasks', {
      ...newTask(),
      title: 'Bring lecture notes',
      due: Date.now() + 600000,
    })
    const view = mount('/settings')
    expect(notify).not.toHaveBeenCalled()
    await u.click(screen.getByRole('button', { name: 'Enable desktop reminders' }))
    await waitFor(() => expect(notify).toHaveBeenCalledTimes(1))
    view.unmount()
    mount('/settings')
    expect(notify).toHaveBeenCalledTimes(1)
    await u.click(screen.getByRole('button', { name: 'Disable desktop reminders' }))
    expect(screen.getByRole('button', { name: 'Enable desktop reminders' })).toBeVisible()
  } finally {
    vi.unstubAllGlobals()
  }
})
