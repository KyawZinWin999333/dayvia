import { type Item, type Grant, details, limit, recipient, validate, types } from './model'
const scope = 'https://www.googleapis.com/auth/drive.file'
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
const project = import.meta.env.VITE_GOOGLE_PROJECT_NUMBER
const key = import.meta.env.VITE_GOOGLE_PICKER_KEY
export const configured = Boolean(clientId && project && key)
export function driveLink(id: string) {
  if (!/^[\w-]+$/.test(id)) throw Error('Invalid Google Drive reference.')
  return 'https://drive.google.com/open?id=' + id
}
type ResponseToken = { access_token: string; expires_in: number; error?: string }
interface View {
  setOwnedByMe(value: boolean): View
  setMimeTypes(value: string): View
}
interface Builder {
  addView(v: View): Builder
  setOAuthToken(t: string): Builder
  setDeveloperKey(k: string): Builder
  setAppId(id: string): Builder
  setCallback(cb: (data: { action: string; docs?: { id: string }[] }) => void): Builder
  build(): { setVisible(show: boolean): void }
}
type Scripts = typeof window & {
  google?: {
    accounts?: {
      oauth2: {
        initTokenClient(options: {
          client_id: string
          scope: string
          include_granted_scopes: boolean
          hint?: string
          callback: (t: ResponseToken) => void
          error_callback: () => void
        }): { requestAccessToken: () => void }
      }
    }
    picker?: { DocsView: new () => View; PickerBuilder: new () => Builder }
  }
  gapi?: {
    load: (
      name: string,
      opts: { callback: () => void; onerror: () => void; timeout: number; ontimeout: () => void },
    ) => void
  }
}
const sdk = window as Scripts
function loadScript(url: string) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = url
    script.async = true
    script.onload = () => resolve()
    script.onerror = () =>
      reject(Error('Google could not load. Check your connection and try again.'))
    document.head.append(script)
  })
}
export async function prepareGoogle() {
  if (!sdk.google?.accounts) await loadScript('https://accounts.google.com/gsi/client')
}
export async function authorize(email?: string) {
  const api = sdk.google?.accounts?.oauth2
  if (!configured || !api) throw Error('Set up Google Drive in .env.local and restart Dayvia.')
  const t = await new Promise<ResponseToken>((resolve, reject) => {
    const cancel = () => reject(Error('Drive connection cancelled. Allow pop-ups and try again.'))
    api
      .initTokenClient({
        client_id: clientId,
        scope,
        include_granted_scopes: false,
        hint: email,
        callback: (r) => {
          if (r.error === 'access_denied') {
            reject(
              Error(
                'Google declined access. Check the selected account and, if Dayvia is in Testing, the OAuth test user list.',
              ),
            )
          } else if (r.error || !r.access_token) cancel()
          else resolve(r)
        },
        error_callback: cancel,
      })
      .requestAccessToken()
  })
  const drive = new Drive(t.access_token, Date.now() + Number(t.expires_in) * 1000)
  await drive.identify(email)
  return drive
}
type RawFile = {
  id: string
  name: string
  size: string
  mimeType: string
  modifiedTime: string
  trashed: boolean
  ownedByMe: boolean
  shared: boolean
  properties?: Record<string, string>
  appProperties?: Record<string, string>
  owners?: { emailAddress?: string }[]
  capabilities?: { canEdit?: boolean; canModifyContent?: boolean; canDownload?: boolean }
  permissions?: {
    id: string
    emailAddress?: string
    role: string
    type: string
    deleted?: boolean
  }[]
}
const fields =
  'id,name,size,mimeType,properties,appProperties,modifiedTime,trashed,ownedByMe,owners(emailAddress),shared,capabilities(canEdit,canModifyContent,canDownload),permissions(id,type,role,emailAddress,deleted)'
function convert(f: RawFile): Item {
  if (f.properties?.dayviaVault !== '1')
    throw Error('Choose a document uploaded through Dayvia Vault.')
  const grants: Grant[] = []
  if (f.ownedByMe)
    for (const p of f.permissions || []) {
      if (
        !p.deleted &&
        p.type === 'user' &&
        p.emailAddress &&
        (p.role === 'reader' || p.role === 'writer')
      )
        grants.push({ id: p.id, email: p.emailAddress, role: p.role })
    }
  return {
    id: f.id,
    name: f.name,
    type: f.mimeType,
    size: Number(f.size),
    modified: Date.parse(f.modifiedTime),
    trash: Boolean(f.trashed),
    source: 'drive',
    owner: f.ownedByMe ? 'You' : f.owners?.[0]?.emailAddress || 'Shared with you',
    role: f.ownedByMe
      ? 'owner'
      : f.capabilities?.canModifyContent && f.capabilities.canEdit !== false
        ? 'writer'
        : 'reader',
    shared: f.shared,
    grants,
    folder: f.appProperties?.folder || '',
    locked: f.appProperties?.protected === 'yes',
    downloadable: f.capabilities?.canDownload === true,
  }
}
const path = (id: string) => '/files/' + encodeURIComponent(id)
const json = (body: unknown, method = 'PATCH') => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})
export class Drive {
  email = ''
  constructor(
    private readonly token: string,
    readonly expires: number,
  ) {}
  private async request(url: string, init: RequestInit = {}, upload = false) {
    if (this.expires <= Date.now()) throw Error('Drive session expired. Disconnect and reconnect.')
    const headers = new Headers(init.headers)
    headers.set('Authorization', 'Bearer ' + this.token)
    const response = await fetch(
      'https://www.googleapis.com' + (upload ? '/upload' : '') + '/drive/v3' + url,
      { ...init, headers, credentials: 'omit', referrerPolicy: 'no-referrer' },
    )
    if (!response.ok) {
      const detail = await response.json().catch(() => null)
      const reason = detail?.error?.errors?.[0]?.reason
      if (reason === 'storageQuotaExceeded')
        throw Error('Your Google Drive is full. Free up space and try again.')
      if (reason === 'accessNotConfigured' || reason === 'serviceDisabled')
        throw Error('Enable Google Drive API in the project that owns your OAuth client.')
      if (reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded')
        throw Error('Drive has reached a request limit. Wait and try again.')
      const message = (
        {
          401: 'Drive session expired. Disconnect and reconnect.',
          403: 'Drive denied this action. Check permissions, account restrictions and available space.',
          404: 'File inaccessible. Refresh or select the file in Google Picker.',
          429: 'Drive is busy. Please try again later.',
        } as Record<number, string>
      )[response.status]
      throw Error(
        message ||
          'Google Drive request failed (' + response.status + '). Refresh before retrying.',
      )
    }
    return response
  }
  async identify(expected?: string) {
    const info = await (await this.request('/about?fields=user(emailAddress)')).json()
    this.email = info.user?.emailAddress?.toLowerCase()
    if (!this.email || (expected && expected.toLowerCase() !== this.email))
      throw Error('Use the Google account that matches your verified Dayvia email.')
  }
  async list() {
    const result: Item[] = []
    let token = ''
    do {
      const query = new URLSearchParams({
        fields: 'nextPageToken,files(' + fields + ')',
        pageSize: '100',
        spaces: 'drive',
      })
      if (token) query.set('pageToken', token)
      const page: { files: RawFile[]; nextPageToken?: string } = await (
        await this.request('/files?' + query)
      ).json()
      for (const file of page.files)
        if (file.properties?.dayviaVault === '1' && (file.ownedByMe || !file.trashed))
          result.push(convert(file))
      token = page.nextPageToken || ''
    } while (token)
    return result
  }
  async get(id: string) {
    return convert(await (await this.request(path(id) + '?fields=' + fields)).json())
  }
  async upload(file: File, folder: string) {
    validate(file)
    const values = details(file.name, folder)
    const data = {
      name: values.name,
      mimeType: file.type,
      properties: { dayviaVault: '1' },
      appProperties: { folder: values.folder },
      writersCanShare: false,
    }
    const boundary = 'dayvia_' + crypto.randomUUID()
    const body = new Blob([
      '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',
      JSON.stringify(data),
      '\r\n--' + boundary + '\r\nContent-Type: ' + file.type + '\r\n\r\n',
      file,
      '\r\n--' + boundary + '--\r\n',
    ])
    const r = await this.request(
      '/files?uploadType=multipart&fields=' + fields,
      {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
        body,
      },
      true,
    )
    return convert(await r.json())
  }
  async content(i: Item) {
    if (!i.downloadable || !types.includes(i.type) || !i.size || i.size > limit)
      throw Error(
        'Open this document in Drive. In-app downloads support the listed file types up to 5 MB.',
      )
    const res = await this.request(path(i.id) + '?alt=media')
    const blob = await res.blob()
    if (blob.size !== i.size) throw Error('The file changed. Refresh and try again.')
    return blob.slice(0, blob.size, i.type)
  }
  async update(i: Item, values: Partial<Pick<Item, 'name' | 'folder' | 'locked' | 'trash'>>) {
    const fresh = await this.get(i.id)
    if (
      fresh.role !== 'owner' ||
      fresh.modified !== i.modified ||
      fresh.locked !== i.locked ||
      fresh.trash !== i.trash
    )
      throw Error('This file changed or is read-only. Refresh first.')
    if (fresh.locked && values.locked !== false) throw Error('Remove protection first.')
    if (values.trash && (fresh.shared || fresh.grants.length))
      throw Error('Revoke sharing before moving this file to Trash.')
    await this.request(
      path(i.id),
      json({
        name: values.name,
        trashed: values.trash,
        appProperties: {
          folder: values.folder,
          protected: values.locked === undefined ? undefined : values.locked ? 'yes' : 'no',
        },
      }),
    )
  }
  async replace(i: Item, file: File) {
    validate(file)
    const fresh = await this.get(i.id)
    if (
      fresh.role === 'reader' ||
      fresh.trash ||
      fresh.locked ||
      fresh.modified !== i.modified ||
      file.type !== fresh.type
    )
      throw Error('Check the file type and editing permission, then refresh.')
    await this.request(
      path(i.id) + '?uploadType=media',
      { method: 'PATCH', headers: { 'Content-Type': file.type }, body: file },
      true,
    )
  }
  async share(item: Item, address: string, role: Grant['role'] | null) {
    const email = recipient(address, this.email)
    const current = await this.get(item.id)
    if (current.role !== 'owner' || current.trash)
      throw Error('Only the owner can share an active file.')
    const permission = current.grants.find((p) => p.email.toLowerCase() === email)
    const displayed = item.grants.find((p) => p.email.toLowerCase() === email)
    if (displayed?.id !== permission?.id || displayed?.role !== permission?.role)
      throw Error(
        'Access changed in Drive. Close this window and refresh the library before changing permissions.',
      )
    const url = path(item.id) + '/permissions'
    if (permission)
      await this.request(
        url + '/' + encodeURIComponent(permission.id),
        role ? json({ role }) : { method: 'DELETE' },
      )
    else if (role)
      await this.request(
        url + '?sendNotificationEmail=true',
        json({ type: 'user', emailAddress: email, role }, 'POST'),
      )
    else throw Error('Access has already changed. Refresh the library.')
  }
  async pick() {
    if (!sdk.gapi) await loadScript('https://apis.google.com/js/api.js')
    await new Promise<void>((resolve, reject) => {
      const fail = () =>
        reject(Error('Google Picker is unavailable. Check your setup and browser.'))
      if (!sdk.gapi) return fail()
      sdk.gapi.load('picker', { callback: resolve, onerror: fail, timeout: 15000, ontimeout: fail })
    })
    const picker = sdk.google?.picker
    if (!picker) throw Error('Enable the Google Picker API for this project.')
    const id = await new Promise<string>((resolve, reject) => {
      const view = new picker.DocsView().setOwnedByMe(false).setMimeTypes(types.join(','))
      new picker.PickerBuilder()
        .addView(view)
        .setAppId(project)
        .setDeveloperKey(key)
        .setOAuthToken(this.token)
        .setCallback((data) => {
          if (data.action === 'error')
            reject(
              Error(
                'Google Picker could not open. Check the Picker API key, website restrictions and project number.',
              ),
            )
          if (data.action === 'picked') resolve(data.docs?.[0]?.id || '')
          if (data.action === 'cancel') resolve('')
        })
        .build()
        .setVisible(true)
    })
    if (id) {
      const selected = await this.get(id)
      if (selected.role === 'owner' || selected.trash) throw Error('Choose a file shared with you.')
      return selected
    }
  }
}
