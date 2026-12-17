import { Blob as NodeBlob } from 'node:buffer'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterAll, beforeEach, expect, it, vi } from 'vitest'
import { createItem, type Grant, type Item } from '@/features/vault/model'
import { localVault } from '@/features/vault/local'

// Exercise the real session and dialogs without sending a request or an invitation.
const account = {
  uid: 'test-owner',
  email: 'owner@example.test',
  emailVerified: true,
  getIdTokenResult: async () => ({ claims: { email_verified: true } }),
  reload: vi.fn(),
}
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, notify: (user: typeof account) => void) => {
    notify(account)
    return () => {}
  },
}))
vi.mock('@/services/firebase', async () => {
  const { localRepository } = await import('@/services/repository')
  return { auth: {}, ensureProfile: vi.fn(), cloudRepository: () => localRepository }
})
vi.mock('@/hooks/useTeams', () => ({ useTeams: () => ({ teams: [], invites: [], teamError: '' }) }))
const accepts = vi.fn()
vi.mock('@/features/vault/directory', () => ({ accepts: (email: string) => accepts(email) }))
const data = new File(['hello'], 'Notes.txt', { type: 'text/plain' })
let files: Item[]
const session = {
  email: account.email,
  expires: Date.now() + 3600000,
  list: async () => [...files],
  get: async (id: string) => {
    const row = files.find((f) => f.id === id)
    if (!row) throw Error('File inaccessible.')
    return row
  },
  pick: vi.fn<() => Promise<Item | undefined>>(),
  content: async () => new NodeBlob(['hello'], { type: 'text/plain' }),
  share: vi.fn(async (item: Item, email: string, role: Grant['role'] | null) => {
    files = [{ ...item, grants: role ? [{ id: 'grant', role, email }] : [] }]
  }),
}
const connect = vi.fn(async (email: string) => {
  expect(email).toBe(account.email)
  return session
})
vi.mock('@/features/vault/drive', async (original) => {
  const api = await original<typeof import('@/features/vault/drive')>()
  return {
    ...api,
    configured: true,
    prepareGoogle: async () => {},
    authorize: (email: string) => connect(email),
  }
})
vi.stubEnv('VITE_DATA_MODE', 'firebase')
const { App } = await import('@/App')
afterAll(() => vi.unstubAllEnvs())
beforeEach(() => {
  vi.clearAllMocks()
  account.emailVerified = true
  files = [{ ...createItem(data, 'School').item, source: 'drive' }]
})
const click = async (name: string | RegExp) => {
  await userEvent.click(await screen.findByRole('button', { name }))
}
function start(route = '/vault') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  )
}
async function openDrive() {
  start()
  await click('Connect Drive')
  await click('Continue with Google')
  await click('Open Notes.txt')
  expect(connect).toHaveBeenCalledWith(account.email)
}
it('keeps the signed-in overview free of practice controls', async () => {
  start('/')
  expect(await screen.findByText('Firebase workspace')).toBeVisible()
  expect(screen.queryByText(/try sample data|sample workspace/i)).toBeNull()
  expect(screen.getByRole('button', { name: 'Add task' })).toBeVisible()
})
it('blocks Drive connection before email verification', async () => {
  account.emailVerified = false
  start()
  await click('Connect Drive')
  expect(await screen.findByText(/Verify your Dayvia email/)).toBeVisible()
  expect(connect).not.toHaveBeenCalled()
})
it('keeps a saved offline copy separate from the live Drive document', async () => {
  await openDrive()
  await click('Save offline copy')
  await screen.findByText(/Saved to Offline in this browser/)
  await click('Disconnect')
  await click(/^Offline/)
  await click('Open Notes.txt')
  expect(screen.getByText(/Offline copy/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Move to Trash' })).toBeNull()
  expect(await localVault('other-user').list()).toHaveLength(0)
  await click('Remove offline copy')
  await click('Confirm')
  await waitFor(async () => expect(await localVault(account.uid).list()).toHaveLength(0))
  expect(files).toHaveLength(1)
})
it('requires opt-in for a new grant and lets the owner revoke even after opt-out', async () => {
  const peer = 'reader@example.test'
  await openDrive()
  await userEvent.click(screen.getByText('Share and manage access'))
  const modal = within(screen.getByRole('dialog'))
  await userEvent.type(modal.getByLabelText('Recipient email'), peer)
  accepts.mockResolvedValue(false)
  await click('Share')
  await screen.findByText(/Ask the recipient/)
  expect(session.share).not.toHaveBeenCalled()
  accepts.mockResolvedValue(true)
  await click('Share')
  await click('Open Notes.txt')
  await click('Make editor')
  await click('Open Notes.txt')
  accepts.mockResolvedValue(false)
  await click('Revoke')
  await screen.findByText(/Direct permission revoked/)
  expect(session.share.mock.calls.map(([, email, role]) => [email, role])).toEqual([
    [peer, 'reader'],
    [peer, 'writer'],
    [peer, null],
  ])
})

it('updates a viewer dialog on promotion and closes it after access is removed', async () => {
  const shared: Item = { ...files[0], role: 'reader', owner: 'Team' }
  files = [shared]
  accepts.mockResolvedValue(true)
  start()
  await click('Connect Drive')
  await click('Continue with Google')
  await click(/^Shared with Me/)
  await click('Open Notes.txt')
  expect(screen.getByText(/View only/)).toBeVisible()
  expect(screen.queryByText('Upload a new version')).toBeNull()
  await click('Preview')
  expect(await screen.findByText('hello')).toBeVisible()
  files = [{ ...shared, role: 'writer' }]
  window.dispatchEvent(new Event('focus'))
  expect(await screen.findByText('Upload a new version')).toBeInTheDocument()
  expect(screen.queryByText('Share and manage access')).toBeNull()
  await click('Preview')
  await screen.findByText('hello')
  files = []
  window.dispatchEvent(new Event('focus'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.queryByText('hello')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Open Notes.txt' })).toBeNull()
})
it('opens a Picker result before the Drive listing catches up and retries an opt-in check', async () => {
  session.pick.mockResolvedValueOnce({ ...files[0], role: 'reader' })
  accepts.mockRejectedValueOnce(Error('offline')).mockResolvedValue(true)
  files = []
  start()
  await click('Connect Drive')
  await click('Continue with Google')
  await click(/^Shared with Me/)
  await click('Retry invitations')
  await screen.findByRole('button', { name: 'Stop invitations' })
  await click('Find shared file')
  expect(await screen.findByText(/View only/)).toBeVisible()
})
