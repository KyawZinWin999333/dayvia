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
it('captures, reviews and persists a real task; supports edit, complete, reopen and delete', async () => {
  const u = userEvent.setup()
  const app = mount()
  await u.type(
    screen.getByRole('textbox', { name: 'Describe a task' }),
    'Finish ML assignment by Friday at 1 pm, 90 minutes',
  )
  await u.click(screen.getByRole('button', { name: 'Review task' }))
  const form = screen.getByRole('dialog')
  expect(within(form).getByLabelText('Task title')).toHaveValue('Finish ML assignment')
  expect((within(form).getByLabelText('Deadline') as HTMLInputElement).value).toMatch(/T13:00$/)
  expect(within(form).getByLabelText('Estimate (minutes)')).toHaveValue(90)
  await u.click(within(form).getByRole('button', { name: 'Create task' }))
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
  await u.click(screen.getByRole('button', { name: 'Review as task' }))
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
