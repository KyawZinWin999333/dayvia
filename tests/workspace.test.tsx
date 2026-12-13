import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '@/App'

const openApp = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
afterEach(() => vi.restoreAllMocks())

it('saves, restores, edits and clears a date-specific focus', async () => {
  const user = userEvent.setup()
  const app = openApp()
  await user.click(screen.getByRole('button', { name: 'Set daily focus' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByRole('button', { name: 'Save focus' })).toBeDisabled()
  await user.type(within(dialog).getByRole('textbox'), 'Finish my database diagram')
  await user.click(within(dialog).getByRole('button', { name: 'Save focus' }))
  expect(screen.getByRole('heading', { name: 'Finish my database diagram' })).toBeVisible()
  app.unmount()
  openApp()
  await user.click(screen.getByRole('button', { name: 'Edit daily focus' }))
  const input = screen.getByRole('textbox')
  await user.clear(input)
  await user.type(input, 'Review the schema')
  await user.click(screen.getByRole('button', { name: 'Save focus' }))
  expect(screen.getByRole('heading', { name: 'Review the schema' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Next week' }))
  expect(screen.getByRole('button', { name: 'Set daily focus' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Previous week' }))
  await user.click(screen.getByRole('button', { name: 'Edit daily focus' }))
  await user.click(screen.getByRole('button', { name: 'Clear focus' }))
  expect(screen.getByRole('heading', { name: 'No focus entries this week' })).toBeVisible()
})
it('navigates calendar months, selects dates and returns to today', async () => {
  const user = userEvent.setup()
  openApp('/calendar')
  const calendar = screen.getByRole('region', { name: 'Monthly calendar' })
  const currentMonth = within(calendar).getByRole('heading').textContent
  await user.click(screen.getByRole('button', { name: 'Next month' }))
  expect(within(calendar).getByRole('heading').textContent).not.toBe(currentMonth)
  const selected = within(calendar).getAllByRole('button', { pressed: false })[12]
  await user.click(selected)
  expect(selected).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: 'Go to today' }))
  expect(within(calendar).getByRole('heading').textContent).toBe(currentMonth)
  expect(within(calendar).getByRole('button', { current: 'date' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})
it('retains the selected theme across visits', async () => {
  const user = userEvent.setup()
  const app = openApp('/settings')
  await user.click(screen.getByRole('button', { name: 'Dark' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  app.unmount()
  openApp()
  expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeVisible()
})
it('keeps the draft visible if local storage rejects a write', async () => {
  const user = userEvent.setup()
  openApp()
  await user.click(screen.getByRole('button', { name: 'Set daily focus' }))
  await user.type(screen.getByRole('textbox'), 'Keep this draft')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceeded')
  })
  await user.click(screen.getByRole('button', { name: 'Save focus' }))
  expect(screen.getByRole('alert')).toHaveTextContent('could not save')
  expect(screen.getByRole('textbox')).toHaveValue('Keep this draft')
})
it('cancelling an edit discards its draft', async () => {
  const user = userEvent.setup()
  openApp()
  await user.click(screen.getByRole('button', { name: 'Set daily focus' }))
  await user.type(screen.getByRole('textbox'), 'Unsaved')
  fireEvent(screen.getByRole('dialog'), new Event('cancel'))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Set daily focus' })).toBeVisible()
})
