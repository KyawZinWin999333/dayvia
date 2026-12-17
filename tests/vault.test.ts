import { afterEach, describe, it, expect, vi } from 'vitest'
import { Drive } from '@/features/vault/drive'
import { localVault } from '@/features/vault/local'
import {
  createItem,
  selectedDocument,
  canChange,
  select,
  validate,
  limit,
  recipient,
  details,
} from '@/features/vault/model'
const file = () => new File(['abc'], 'Essay.txt', { type: 'text/plain' })
const raw = {
  id: 'id1',
  name: 'Essay.txt',
  mimeType: 'text/plain',
  size: '3',
  modifiedTime: '2026-01-01T00:00:00Z',
  ownedByMe: true,
  properties: { dayviaVault: '1' },
  capabilities: { canDownload: true },
}
const mine = {
  ...createItem(file(), 'Year 3').item,
  id: 'id1',
  source: 'drive' as const,
  modified: Date.parse(raw.modifiedTime),
}
const drive = () => new Drive('test-only', Date.now() + 30000)
function replay(...results: unknown[]) {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => {
    expect(_url).toMatch(/^https:\/\/www\.googleapis\.com\//)
    expect(_init.credentials).toBe('omit')
    const value = results.shift()
    if (value === undefined) throw Error('Unexpected request')
    return {
      ok: typeof value !== 'number',
      status: value,
      json: async () => value,
      blob: async () => value,
    }
  })
  vi.stubGlobal('fetch', fetch)
  return fetch.mock.calls
}
afterEach(() => vi.unstubAllGlobals())
describe('Vault library', () => {
  it('rejects empty, oversized and unsupported files', () => {
    expect(() => validate(new Blob([], { type: 'text/plain' }))).toThrow()
    expect(() => validate(new Blob(['a'], { type: 'text/html' }))).toThrow()
    expect(() => validate({ size: limit + 1, type: 'text/plain' } as Blob)).toThrow()
    expect(() => details('  ', '')).toThrow()
    expect(() => details('notes', '文'.repeat(40))).toThrow()
  })
  it('keeps files across routes but isolates accounts and device-only storage', async () => {
    const row = createItem(file(), 'Year 3')
    await localVault('owner').put(row)
    expect(select(await localVault('owner').list(), 'My Files', 'ESSAY', 'Year 3')).toEqual([
      row.item,
    ])
    expect(await localVault('other').list()).toEqual([])
    expect(await localVault().list()).toEqual([])
  })
  it('keeps incoming, outgoing, offline and trash views distinct', () => {
    const rows = [
      { ...mine, role: 'reader' as const },
      { ...mine, role: 'writer' as const },
      { ...mine, grants: [{ id: 'a', email: 'amira@example.test', role: 'reader' as const }] },
      { ...mine, name: 'Draft.txt', trash: true },
      { ...mine, snapshot: true },
    ]
    expect(select(rows, 'Shared with Me')).toHaveLength(2)
    expect(select(rows, 'Shared by Me', 'AMIRA')).toHaveLength(1)
    expect(select(rows, 'Trash')).toHaveLength(1)
    expect(select(rows, 'Offline')[0].snapshot).toBe(true)
    expect(select(rows, 'My Files', 'draft')).toHaveLength(0)
  })
  it('allows editor content replacement but reserves sharing and trash for owners', () => {
    for (const role of ['reader', 'writer'] as const) {
      expect(canChange({ ...mine, role }, 'share')).toBe(false)
      expect(canChange({ ...mine, role }, 'trash')).toBe(false)
      expect(canChange({ ...mine, role }, 'replace')).toBe(role === 'writer')
    }
    expect(canChange({ ...mine, snapshot: true }, 'edit')).toBe(false)
    expect(canChange({ ...mine, locked: true }, 'trash')).toBe(false)
    expect(canChange({ ...mine, trash: true }, 'erase')).toBe(false)
    expect(canChange({ ...mine, trash: true, source: 'device' }, 'erase')).toBe(true)
  })
  it('requires one other address', () => {
    expect(recipient(' Peer@Example.org ', 'owner@example.org')).toBe('peer@example.org')
    expect(() => recipient('owner@example.org', 'Owner@example.org')).toThrow()
    expect(() => recipient('one@example.org,two@example.org', '')).toThrow()
  })
})
describe('Drive API contract with simulated responses', () => {
  it('checks the signed-in email and refuses expired sessions', async () => {
    const calls = replay({ user: { emailAddress: 'other@example.org' } })
    await expect(drive().identify('owner@example.org')).rejects.toThrow(/verified/)
    await expect(new Drive('expired', 0).list()).rejects.toThrow(/expired/)
    expect(calls).toHaveLength(1)
  })
  it('filters non-Vault files, handles paging and reads editor access from Drive', async () => {
    const calls = replay(
      { files: [{ ...raw, properties: {} }, raw], nextPageToken: 'next' },
      {
        files: [{ ...raw, id: 'id2', ownedByMe: false, capabilities: { canModifyContent: true } }],
      },
    )
    const rows = await drive().list()
    expect(rows.map((i) => i.role)).toEqual(['owner', 'writer'])
    expect(calls[1][0]).toContain('pageToken=next')
    expect(new Headers(calls[0][1].headers).get('Authorization')).toBe('Bearer test-only')
  })
  it('uploads bytes and metadata using multipart Drive upload', async () => {
    const calls = replay(raw)
    await drive().upload(file(), 'Year 3')
    expect(calls[0][0]).toContain('/upload/drive/v3/files?uploadType=multipart')
    expect(calls[0][1].body).toBeInstanceOf(Blob)
    expect(calls[0][1].method).toBe('POST')
  })
  it('creates a named permission, switches roles, and revokes by permission ID', async () => {
    const email = 'peer@example.org'
    const shared = {
      ...raw,
      permissions: [{ type: 'user', role: 'reader', id: 'p42', emailAddress: email }],
    }
    const calls = replay(raw, {}, shared, {}, shared, {})
    const api = drive()
    await api.share(mine, email, 'reader')
    const granted = { ...mine, grants: [{ id: 'p42', role: 'reader' as const, email }] }
    await api.share(granted, email, 'writer')
    await api.share(granted, email, null)
    expect(calls[1][0]).toContain('sendNotificationEmail=true')
    expect(JSON.parse(String(calls[1][1].body))).toEqual({
      emailAddress: email,
      type: 'user',
      role: 'reader',
    })
    expect(calls[3][1].method).toBe('PATCH')
    expect(calls[5][0]).toContain('/permissions/p42')
    expect(calls[5][1].method).toBe('DELETE')
  })
  it('prevents sharing a received file or modifying a locked or shared file through trash', async () => {
    const calls = replay(
      { ...raw, ownedByMe: false },
      { ...raw, appProperties: { protected: 'yes' } },
      { ...raw, shared: true },
    )
    await expect(drive().share(mine, 'peer@example.org', 'writer')).rejects.toThrow()
    await expect(drive().update(mine, { trash: true })).rejects.toThrow()
    await expect(drive().update(mine, { trash: true })).rejects.toThrow()
    expect(calls).toHaveLength(3)
  })
  it('never silently re-grants a permission revoked in another window', async () => {
    const email = 'peer@example.org'
    const calls = replay(raw)
    await expect(
      drive().share(
        { ...mine, grants: [{ id: 'removed', role: 'reader', email }] },
        email,
        'writer',
      ),
    ).rejects.toThrow(/Access changed/)
    expect(calls).toHaveLength(1)
  })
  it('rechecks editing permission before replacing file bytes', async () => {
    const calls = replay({
      ...raw,
      ownedByMe: false,
      capabilities: { canEdit: false, canModifyContent: true },
    })
    await expect(drive().replace({ ...mine, role: 'writer' }, file())).rejects.toThrow(
      /editing permission/,
    )
    expect(calls).toHaveLength(1)
  })
  it('moves to trash and restores without deleting Drive originals', async () => {
    const calls = replay(raw, {}, { ...raw, trashed: true }, {})
    await drive().update(mine, { trash: true })
    await drive().update({ ...mine, trash: true }, { trash: false })
    expect([calls[1], calls[3]].map((c) => JSON.parse(String(c[1].body)).trashed)).toEqual([
      true,
      false,
    ])
    expect(calls.every((c) => c[1].method !== 'DELETE')).toBe(true)
  })
  it('rejects a stale viewer edit and a revoked download', async () => {
    const calls = replay({ ...raw, ownedByMe: false }, 403)
    await expect(drive().replace(mine, file())).rejects.toThrow()
    await expect(drive().content(mine)).rejects.toThrow(/denied/)
    expect(calls).toHaveLength(2)
  })
})
it('rejects permanent deletion after a file was restored elsewhere', async () => {
  const store = localVault('restore')
  const row = createItem(file(), 'Old')
  const i = { ...row.item, trash: true }
  await store.put({ ...row, item: i })
  await store.put({ ...(await store.read(i)), item: { ...i, trash: false } })
  await expect(store.remove(i)).rejects.toThrow(/Refresh/)
  expect(select(await store.list(), 'My Files', i.name)).toHaveLength(1)
})

describe('Windows file selection', () => {
  it.each([
    ['paper.PDF', '', 'application/pdf'],
    ['notes.txt', 'application/octet-stream', 'text/plain'],
    ['results.csv', 'application/vnd.ms-excel', 'text/csv'],
    ['work.docx', '', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ])('handles a generic Windows file type for %s', (name, type, expected) => {
    const file = new File(['abc'], name, { type, lastModified: 123 })
    const normalized = selectedDocument(file)
    expect(normalized.type).toBe(expected)
    expect(normalized.size).toBe(file.size)
    expect(normalized.lastModified).toBe(file.lastModified)
  })
  it('does not accept unsupported, mismatched or empty files', () => {
    expect(() => selectedDocument(new File(['abc'], 'notes.exe'))).toThrow(/extension/)
    expect(() => selectedDocument(new File(['abc'], 'notes.pdf', { type: 'text/html' }))).toThrow(
      /disagree/,
    )
    expect(() => selectedDocument(new File([], 'empty.txt'))).toThrow(/empty/)
  })
})
