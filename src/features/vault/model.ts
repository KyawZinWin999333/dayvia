export type Grant = { id: string; email: string; role: 'reader' | 'writer' }
export type Item = {
  id: string
  source: 'device' | 'drive' | 'sample'
  name: string
  type: string
  size: number
  modified: number
  folder: string
  locked: boolean
  trash: boolean
  owner: string
  role: 'owner' | 'writer' | 'reader'
  grants: Grant[]
  downloadable: boolean
  shared?: boolean
  snapshot?: boolean
}
export type Stored = { item: Item; blob: Blob }
const extensions = new Map([
  ['pdf', 'application/pdf'],
  ['txt', 'text/plain'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['png', 'image/png'],
  ['webp', 'image/webp'],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['csv', 'text/csv'],
])
export const types = [...new Set(extensions.values())]
export const fileAccept = [...extensions.keys()].map((ext) => '.' + ext).join(',')
export const limit = 5 * 1024 * 1024
export function validate(file: Blob) {
  if (!file.size) throw Error('This file is empty. Choose a document with content.')
  if (file.size > limit) throw Error('This file exceeds 5 MB. Choose a smaller document.')
  if (!types.includes(file.type))
    throw Error('Choose a PDF, JPG, PNG, WebP, TXT, CSV, DOCX, PPTX or XLSX file.')
}

// Windows can report no MIME type for Office documents or the Excel type
// for a CSV. Resolve only known extensions with these specific fallback types.
export function selectedDocument(file: File) {
  const ext = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase()
  const mime = ext && extensions.get(ext)
  if (!mime) throw Error('Use a supported extension, such as .pdf, .txt or .docx.')
  const generic = !file.type || file.type === 'application/octet-stream'
  const csv =
    ext === 'csv' &&
    ['text/plain', 'application/vnd.ms-excel', 'application/csv'].includes(file.type)
  const alias = (ext === 'jpg' || ext === 'jpeg') && file.type === 'image/jpg'
  if (file.type !== mime && !generic && !csv && !alias)
    throw Error('The file type and name disagree. Export it again in a supported format.')
  const normalized =
    file.type === mime
      ? file
      : new File([file], file.name, { type: mime, lastModified: file.lastModified })
  validate(normalized)
  return normalized
}
export function details(name: string, folder: string) {
  name = name.trim()
  folder = folder.trim()
  if (!name || name.length > 255 || /[\\/]/.test(name))
    throw Error('Enter a file name without slashes (max 255 characters).')
  if (new TextEncoder().encode(folder).length > 100)
    throw Error('Use a shorter folder name (up to 100 bytes).')
  return { name, folder }
}
export function createItem(file: File, folder: string, sample = false): Stored {
  validate(file)
  return {
    item: {
      ...details(file.name, folder),
      id: crypto.randomUUID(),
      source: sample ? 'sample' : 'device',
      size: file.size,
      type: file.type,
      modified: Date.now(),
      locked: false,
      trash: false,
      owner: 'You',
      role: 'owner',
      grants: [],
      downloadable: true,
    },
    blob: file,
  }
}
export const tabs = ['My Files', 'Shared with Me', 'Shared by Me', 'Offline', 'Trash'] as const
export type Tab = (typeof tabs)[number]
export function select(items: Item[], tab: Tab, search = '', folder = '') {
  const term = search.trim().toLowerCase()
  return items
    .filter((i) => {
      if (i.trash !== (tab === 'Trash') || (folder && folder !== i.folder)) return false
      if (tab === 'Offline' ? !i.snapshot : i.snapshot) return false
      if (tab === 'Shared with Me' ? i.role === 'owner' : i.role !== 'owner') return false
      if (tab === 'Shared by Me' && !i.shared && !i.grants.length) return false
      return [i.name, i.folder, i.owner, ...i.grants.map((g) => g.email)].some((x) =>
        x.toLowerCase().includes(term),
      )
    })
    .sort((a, b) => b.modified - a.modified)
}
export function canChange(
  i: Item,
  action: 'edit' | 'trash' | 'restore' | 'lock' | 'share' | 'erase' | 'replace',
) {
  if (i.snapshot || i.role === 'reader') return false
  if (i.role === 'writer') return action === 'replace' && !i.trash && !i.locked
  if (i.trash)
    return action === 'restore' || (action === 'erase' && i.source !== 'drive' && !i.locked)
  if (action === 'restore' || action === 'erase') return false
  if (action === 'lock' || action === 'share') return true
  return !i.locked
}
export function recipient(email: string, own: string) {
  const value = email.trim().toLowerCase()
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(value) || value === own.toLowerCase())
    throw Error('Enter another person’s Google account email.')
  return value
}
export const bytes = (n: number) =>
  n < 1024 ? n + ' B' : n < 1048576 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'
export function download(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
