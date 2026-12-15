import { Receive } from './Receive'
import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import {
  Folder,
  FileText,
  Cloud,
  CloudOff,
  Upload,
  RefreshCw,
  HardDrive,
  Users,
  Send,
  Trash2,
  LockKeyhole,
  Search,
  Ellipsis,
  Download,
  Check,
  Plus,
  ExternalLink,
  ShieldCheck,
  Image,
  FileSpreadsheet,
  Presentation,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Heading, Modal, useSubmit, Empty } from '@/components/common'
import { useSession } from '@/services/session'
import { useDrive } from './Connection'
import { driveLink } from './drive'
import { localVault } from './local'
import {
  tabs,
  types,
  bytes,
  select,
  canChange,
  createItem,
  details,
  download,
  fileAccept,
  selectedDocument,
  recipient,
  type Tab,
  type Item,
  type Grant,
} from './model'
import './vault.css'

const icons = [Folder, Users, Send, HardDrive, Trash2]
const hints = [
  'Upload a document here or try the sample library.',
  'Connect Drive, then use “Find shared file” to select a Vault document someone sent to your Google account.',
  'Upload a document to Drive and choose Share to invite someone by email.',
  'Save an offline copy of a Drive file you own. Device files are already stored locally.',
  'Files you move to Trash can be restored here.',
]
function FileIcon({ type }: { type: string }) {
  const [Icon, tone] = type.startsWith('image/')
    ? ([Image, 'rose'] as const)
    : type.includes('sheet') || type === 'text/csv'
      ? ([FileSpreadsheet, 'green'] as const)
      : type.includes('presentation')
        ? ([Presentation, 'amber'] as const)
        : ([FileText, type === 'application/pdf' ? 'rose' : 'blue'] as const)
  return (
    <span className={'v-icon ' + tone}>
      <Icon size={21} />
    </span>
  )
}

export function Vault() {
  const { identity, sampleBlobs, switchSample, report } = useSession()
  const { drive, connect, disconnect } = useDrive()
  const storage = useMemo(
    () => localVault(identity?.uid, sampleBlobs),
    [identity?.uid, sampleBlobs],
  )
  const [local, setLocal] = useState<Item[]>([]),
    [remote, setRemote] = useState<Item[]>([])
  const [tab, setTab] = useState<Tab>('My Files'),
    [folder, setFolder] = useState(''),
    [search, setSearch] = useState('')
  const [dialog, show] = useState<'upload' | Item | null>(null),
    [issue, problem] = useState(''),
    [loading, loadingSet] = useState(true)
  const [uploadFolder, setUploadFolder] = useState(''),
    [destination, dest] = useState('device')
  const { run, busy, errorNode } = useSubmit()
  const generation = useRef(0)
  const reload = useCallback(async () => {
    const turn = ++generation.current
    loadingSet(true)
    problem('')
    const refresh = async (load: () => Promise<Item[]>, set: (v: Item[]) => void) => {
      try {
        const rows = await load()
        if (turn === generation.current) set(rows)
      } catch (e) {
        if (turn === generation.current) {
          set([])
          problem(e instanceof Error ? e.message : 'Unable to load the library.')
        }
      }
    }
    await Promise.all([
      refresh(storage.list, setLocal),
      refresh(() => (drive ? drive.list() : Promise.resolve([])), setRemote),
    ])
    if (turn === generation.current) loadingSet(false)
  }, [storage, drive])
  useEffect(() => {
    void reload()
  }, [reload])
  useEffect(() => {
    show(null)
    setRemote([])
  }, [drive])
  const items = [...local, ...(drive ? remote : [])]
  const visible = select(items, tab, search, folder)
  const folders = [
    ...new Set(
      select(items, tab)
        .map((i) => i.folder)
        .filter(Boolean),
    ),
  ].sort()
  const openTab = (t: Tab) => {
    setTab(t)
    setFolder('')
    setSearch('')
  }
  const sample = !!sampleBlobs
  const upload = () => {
    setUploadFolder(folder)
    dest(drive ? 'drive' : 'device')
    show('upload')
  }
  const current = typeof dialog === 'object' ? dialog : null
  const connected = drive || sample
  return (
    <section className="vault">
      <Heading
        title="Dayvia Vault"
        subtitle="Keep your coursework and shared documents together."
        action={
          <Button onClick={upload}>
            <Upload size={16} />
            Upload file
          </Button>
        }
      />
      <div className="v-banner">
        <div className="v-art" aria-hidden="true">
          <div />
          <i />
          <span>
            <ShieldCheck size={25} />
          </span>
        </div>
        <div className="v-grow">
          <h2>{sample ? 'Practice library' : drive ? drive.email : 'On this device'}</h2>
          <p>
            {sample
              ? 'Try sharing, editing and recovery. No emails will be sent.'
              : drive
                ? 'Drive is connected. Choose where each upload is saved.'
                : 'Files saved here stay in this browser. Connect Drive to share and access them on other devices.'}
          </p>
        </div>
        {!sample && (
          <Button variant="outline" onClick={drive ? disconnect : connect}>
            {drive ? <CloudOff size={17} /> : <Cloud size={17} />}
            {drive ? 'Disconnect' : 'Connect Drive'}
          </Button>
        )}
      </div>
      <nav className="v-tabs" aria-label="Vault sections">
        {tabs.map((t, n) => {
          const Icon = icons[n]
          return (
            <button
              key={t}
              aria-current={tab === t ? 'page' : undefined}
              onClick={() => openTab(t)}
            >
              <Icon size={16} />
              {t}
              <span>{select(items, t).length}</span>
            </button>
          )
        })}
      </nav>
      <div className="v-box">
        {tab === 'Shared with Me' && identity?.verified && <Receive email={identity.email} />}
        <div className="v-tools">
          <label className="v-search">
            <Search size={17} />
            <input
              type="search"
              aria-label="Search files"
              placeholder="Search files, folders or people"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            value={folder}
            aria-label="Filter by folder"
            onChange={(e) => setFolder(e.target.value)}
          >
            <option value="">All folders</option>
            {[...new Set([...folders, folder])].filter(Boolean).map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          {tab === 'Shared with Me' && drive && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await drive.pick()
                  openTab(tab)
                  await reload()
                })
              }
            >
              <Plus size={16} />
              Find shared file
            </Button>
          )}
          <Button
            variant="icon"
            aria-label="Refresh library"
            disabled={loading}
            onClick={() => void run(reload)}
          >
            <RefreshCw size={17} />
          </Button>
        </div>
        {issue && (
          <p role="alert" className="error">
            {issue}
          </p>
        )}
        {!dialog && errorNode}
        {tab === 'Offline' && (
          <p className="v-info">
            These are saved snapshots. They remain on this browser after disconnecting. Refresh a
            copy from My Files to get newer changes.
          </p>
        )}
        {tab === 'Shared with Me' && drive && (
          <p className="v-info">
            Missing a document? Select it once in Google Picker with “Find shared file”.
          </p>
        )}
        {tab === 'Trash' && (
          <p className="v-info">
            Drive automatically clears its trash after 30 days. Device files remain until
            permanently deleted or browser data is cleared.
          </p>
        )}
        {visible.length > 0 ? (
          <>
            <div className="v-row v-label">
              <span>Document</span>
              <span>Folder</span>
              <span>{tab === 'Shared with Me' ? 'Access' : 'Location'}</span>
              <span>Modified</span>
              <span />
            </div>
            {visible.map((i) => (
              <button
                className="v-row"
                key={i.source + i.id}
                onClick={() => show(i)}
                aria-label={'Open ' + i.name}
              >
                <span className="v-title">
                  <FileIcon type={i.type} />
                  <span className="v-grow">
                    <strong>
                      {i.name}
                      {i.locked && <LockKeyhole size={13} aria-label="Protected" />}
                    </strong>
                    <small>
                      {bytes(i.size)}
                      {i.role !== 'owner'
                        ? ' · ' + i.owner
                        : i.grants.length
                          ? ' · ' + i.grants.length + ' shared'
                          : ''}
                      <span className="v-mobile">{i.folder ? ' · ' + i.folder : ''}</span>
                    </small>
                  </span>
                </span>
                <span className="v-folder">{i.folder || 'Unfiled'}</span>
                <span className="v-location">
                  {i.role !== 'owner' ? (
                    i.role === 'writer' ? (
                      'Editor'
                    ) : (
                      'Viewer'
                    )
                  ) : i.snapshot ? (
                    <>
                      <Check size={14} />
                      Offline
                    </>
                  ) : i.source === 'device' ? (
                    <>
                      <HardDrive size={14} />
                      Device
                    </>
                  ) : (
                    <>
                      <Cloud size={15} />
                      {sample ? 'Sample' : 'Drive'}
                    </>
                  )}
                </span>
                <span className="v-date">
                  {new Date(i.modified).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <Ellipsis size={19} />
              </button>
            ))}
          </>
        ) : loading ? (
          <p role="status" className="v-info">
            Opening library…
          </p>
        ) : (
          <div className="v-empty">
            <Empty
              title={
                search || folder
                  ? 'No matching files'
                  : tab === 'My Files'
                    ? 'Add your first document'
                    : 'No files here yet'
              }
            >
              {search || folder ? 'Try a different name or folder.' : hints[tabs.indexOf(tab)]}
            </Empty>
            {search || folder ? (
              <Button variant="outline" onClick={() => openTab(tab)}>
                Clear filters
              </Button>
            ) : tab === 'My Files' && !sample ? (
              <Button variant="outline" onClick={switchSample}>
                Try sample data
              </Button>
            ) : null}
          </div>
        )}
      </div>
      <p className="v-caption">
        PDF, TXT, CSV, DOCX, PPTX, XLSX, JPG, PNG or WebP · Up to 5 MB each
      </p>
      {dialog === 'upload' && (
        <Modal title="Upload file" close={() => show(null)}>
          <form
            className="v-stack"
            onSubmit={(e) => {
              e.preventDefault()
              const selection = new FormData(e.currentTarget).get('file') as File
              void run(async () => {
                const file = selectedDocument(selection)
                if (destination === 'drive') {
                  if (!drive) throw Error('Reconnect Drive.')
                  await drive.upload(file, uploadFolder)
                } else await storage.put(createItem(file, uploadFolder, sample))
                show(null)
                openTab('My Files')
                report(
                  destination === 'drive'
                    ? 'Saved to Google Drive.'
                    : sample
                      ? 'Saved in the temporary sample workspace.'
                      : 'Saved in this browser.',
                )
                await reload()
              })
            }}
          >
            <label>
              Document
              <input name="file" type="file" required accept={fileAccept} />
            </label>
            <label>
              Folder
              <input
                list="v-folders"
                placeholder="Choose or type a new folder"
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
              />
            </label>
            <label>
              Save to
              <select value={destination} onChange={(e) => dest(e.target.value)}>
                <option value="device">{sample ? 'Sample workspace' : 'This browser'}</option>
                {drive && <option value="drive">Google Drive · {drive.email}</option>}
              </select>
            </label>
            <p>
              {sample
                ? 'Sample files disappear when you leave.'
                : destination === 'device'
                  ? 'Keep a backup. Clearing browser data also removes these files.'
                  : 'This file starts private. Share it after uploading.'}
            </p>
            {!sample && !drive && (
              <p>To upload to Google Drive, close this window and select Connect Drive first.</p>
            )}
            {errorNode}
            <Button type="submit" disabled={busy}>
              {busy ? 'Uploading…' : 'Upload'}
            </Button>
          </form>
        </Modal>
      )}
      <datalist id="v-folders">
        {[
          ...new Set(
            select(items, 'My Files')
              .map((i) => i.folder)
              .filter(Boolean),
          ),
        ].map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
      {current && (
        <DocumentPanel
          key={current.id}
          item={current}
          storage={storage}
          close={() => show(null)}
          pinned={local.some((i) => i.snapshot && i.id === current.id)}
          saved={async (message) => {
            show(null)
            setFolder('')
            setSearch('')
            report(message)
            await reload()
          }}
          connected={!!connected}
        />
      )}
    </section>
  )
}

function DocumentPanel({
  item: i,
  storage,
  close,
  pinned,
  saved,
  connected,
}: {
  item: Item
  storage: ReturnType<typeof localVault>
  close: () => void
  pinned: boolean
  saved: (message: string) => Promise<void>
  connected: boolean
}) {
  const { drive } = useDrive()
  const { run, busy, errorNode } = useSubmit()
  const [preview, view] = useState(''),
    [text, setText] = useState<string | null>(null)
  const [name, rename] = useState(i.name),
    [folder, move] = useState(i.folder)
  const [email, address] = useState(''),
    [role, permission] = useState<Grant['role']>('reader')
  const [confirm, ask] = useState<'trash' | 'erase' | 'offline' | 'unlock' | null>(null)
  const [typed, type] = useState('')
  const { identity } = useSession()
  const cloud = i.source === 'drive' && !i.snapshot
  const original = i.role === 'owner' && !i.snapshot && !i.trash
  const can = (action: Parameters<typeof canChange>[1]) => canChange(i, action)
  const eligible = types.includes(i.type) && i.downloadable
  const inline =
    i.type.startsWith('image/') || ['text/plain', 'text/csv', 'application/pdf'].includes(i.type)
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )
  const content = async () => (cloud ? drive!.content(i) : (await storage.read(i)).blob)
  async function save(patch: Partial<Item>, message: string) {
    if (cloud) await drive!.update(i, patch)
    else {
      const latest = await storage.read(i)
      if (latest.item.modified !== i.modified)
        throw Error('This file changed. Close the dialog and refresh.')
      await storage.put({ ...latest, item: { ...i, ...patch, modified: Date.now() } })
    }
    await saved(message)
  }
  async function share(who: string, level: Grant['role'] | null) {
    const value = recipient(who, drive?.email || 'you@example.test')
    if (cloud) {
      const previous = i.grants.find((g) => g.email.toLowerCase() === value)
      if (level && (!previous || level === 'writer')) {
        if (!identity?.verified)
          throw Error('Sign in to a verified Dayvia account to send invitations.')
        if (!(await (await import('./directory')).accepts(value)))
          throw Error(
            'Ask the recipient to verify their email and choose Vault → Shared with Me → Allow invitations.',
          )
      }
      await drive!.share(i, value, level)
    } else {
      const grants = i.grants.filter((g) => g.email !== value)
      if (level) grants.push({ email: value, role: level, id: crypto.randomUUID() })
      await save({ grants }, 'Sample permissions updated. No email sent.')
      return
    }
    await saved(
      level
        ? 'Drive permissions updated.'
        : 'Direct permission revoked. Check for other access in Drive.',
    )
  }
  function action(label: string, fn: () => Promise<void>) {
    return (
      <Button type="button" variant="outline" disabled={busy} onClick={() => void run(fn)}>
        {label}
      </Button>
    )
  }
  const shared = i.shared || i.grants.length > 0
  return (
    <Modal title={i.name} close={close}>
      <div className="v-stack">
        <p>
          {i.folder || 'Unfiled'} · {bytes(i.size)} ·{' '}
          {i.snapshot
            ? 'Offline copy'
            : i.role === 'owner'
              ? 'Owner'
              : i.role === 'writer'
                ? 'Editor'
                : 'Viewer'}
          {i.locked ? ' · Protected' : ''}
        </p>
        {confirm ? (
          <>
            <h3>
              {confirm === 'erase'
                ? 'Permanently delete this file?'
                : confirm === 'offline'
                  ? 'Remove this offline copy?'
                  : confirm === 'unlock'
                    ? 'Remove protection?'
                    : 'Move this file to Trash?'}
            </h3>
            <p>
              {confirm === 'erase'
                ? 'This cannot be undone. Type the full file name to confirm.'
                : confirm === 'offline'
                  ? 'The original will be kept.'
                  : confirm === 'unlock'
                    ? 'This allows changes and deletion in Dayvia.'
                    : cloud
                      ? 'Restore it from Trash within 30 days.'
                      : 'Restore it later from Trash.'}
            </p>
            {confirm === 'erase' && (
              <input
                aria-label="Confirm file name"
                value={typed}
                onChange={(e) => type(e.target.value)}
              />
            )}
            <div className="v-actions">
              <Button variant="outline" onClick={() => ask(null)}>
                Cancel
              </Button>
              <Button
                disabled={busy || (confirm === 'erase' && typed !== i.name)}
                onClick={() =>
                  void run(async () => {
                    if (confirm === 'unlock') await save({ locked: false }, 'Protection removed.')
                    else if (confirm === 'trash') await save({ trash: true }, 'Moved to Trash.')
                    else {
                      await storage.remove(i)
                      await saved(confirm === 'erase' ? 'File deleted.' : 'Offline copy removed.')
                    }
                  })
                }
              >
                Confirm
              </Button>
            </div>
          </>
        ) : i.trash ? (
          <div className="v-actions">
            {can('restore') &&
              action('Restore file', () => save({ trash: false }, 'File restored to My Files.'))}
            {can('erase') && (
              <Button variant="outline" onClick={() => ask('erase')}>
                Delete permanently
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="v-actions">
              {eligible &&
                inline &&
                action('Preview', async () => {
                  const blob = await content()
                  if (i.type.startsWith('text/'))
                    setText(
                      (await blob.slice(0, 100000).text()) +
                        (blob.size > 100000
                          ? '\n… Preview truncated. Download for the full file.'
                          : ''),
                    )
                  else view(URL.createObjectURL(blob))
                })}
              {eligible && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => void run(async () => download(await content(), i.name))}
                >
                  <Download size={15} />
                  Download
                </Button>
              )}
              {cloud && (
                <a className="text-action" href={driveLink(i.id)} target="_blank" rel="noreferrer">
                  Open in Drive <ExternalLink size={14} />
                </a>
              )}
              {i.snapshot && (
                <Button variant="outline" onClick={() => ask('offline')}>
                  Remove offline copy
                </Button>
              )}
            </div>
            {!inline && (
              <p>
                {cloud
                  ? 'Open in Drive to preview this format.'
                  : 'Download and open this format in your document app.'}
              </p>
            )}
            {preview &&
              (i.type === 'application/pdf' ? (
                <object
                  aria-label="Document preview"
                  data={preview}
                  type="application/pdf"
                  className="file-preview"
                >
                  <p>Download the PDF to open it in your reader.</p>
                </object>
              ) : (
                <img src={preview} alt={i.name} className="v-image" />
              ))}
            {text !== null && <pre className="v-text">{text}</pre>}
            {original &&
              i.source === 'device' &&
              (drive ? (
                action('Copy to Google Drive', async () => {
                  const blob = await content()
                  await drive.upload(new File([blob], i.name, { type: i.type }), i.folder)
                  await saved('Drive copy created. Your device original is unchanged.')
                })
              ) : (
                <p>Connect Drive to copy this file to the cloud and share it.</p>
              ))}
            {original && connected && i.source !== 'device' && eligible && (
              <>
                {action(pinned ? 'Refresh offline copy' : 'Save offline copy', async () => {
                  const blob = await content()
                  await storage.put({
                    item: { ...i, snapshot: true, grants: [], shared: false },
                    blob,
                  })
                  await saved('Saved to Offline in this browser.')
                })}
                <p>
                  Offline copies stay in this browser even after disconnecting or trashing the
                  original. Only save copies on a private device.
                </p>
              </>
            )}
            {can('edit') && (
              <details>
                <summary>Rename or move</summary>
                <div className="v-stack">
                  <label>
                    File name
                    <input value={name} onChange={(e) => rename(e.target.value)} />
                  </label>
                  <label>
                    Folder
                    <input
                      list="v-folders"
                      placeholder="Type a folder name"
                      value={folder}
                      onChange={(e) => move(e.target.value)}
                    />
                  </label>
                  {action('Save changes', () => save(details(name, folder), 'File details saved.'))}
                </div>
              </details>
            )}
            {can('replace') && (
              <details>
                <summary>Upload a new version</summary>
                <form
                  className="v-stack"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const selection = new FormData(e.currentTarget).get('version') as File
                    void run(async () => {
                      const file = selectedDocument(selection)
                      if (file.type !== i.type) throw Error('Select a file of the same type.')
                      if (cloud) await drive!.replace(i, file)
                      else {
                        const fresh = await storage.read(i)
                        if (fresh.item.modified !== i.modified)
                          throw Error('Refresh before editing this file.')
                        await storage.put({
                          item: { ...i, modified: Date.now(), size: file.size },
                          blob: file,
                        })
                      }
                      await saved('Version replaced. Refresh any saved offline copy.')
                    })
                  }}
                >
                  <p>Replaces the current contents for everyone. Download a backup first.</p>
                  <input
                    aria-label="New version"
                    name="version"
                    type="file"
                    required
                    accept={fileAccept}
                  />
                  <Button disabled={busy}>Replace contents</Button>
                </form>
              </details>
            )}
            {can('share') && i.source !== 'device' && (
              <details open={shared}>
                <summary>Share and manage access</summary>
                {cloud && !identity?.verified ? (
                  <p>Sign in to a verified Dayvia account to invite other users.</p>
                ) : (
                  <form
                    className="v-stack"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void run(() => share(email, role))
                    }}
                  >
                    <p>
                      {cloud
                        ? 'Use a verified Dayvia email. The recipient must first choose Shared with Me → Allow invitations. Google sends the invitation.'
                        : 'Practice only. No invitation will be sent.'}
                    </p>
                    <label>
                      Recipient email
                      <input
                        required
                        type="email"
                        placeholder="classmate@example.com"
                        value={email}
                        onChange={(e) => address(e.target.value)}
                      />
                    </label>
                    <div className="v-actions">
                      <select
                        aria-label="Permission"
                        value={role}
                        onChange={(e) => permission(e.target.value as Grant['role'])}
                      >
                        <option value="reader">Viewer</option>
                        <option value="writer">Editor</option>
                      </select>
                      <Button disabled={busy}>Share</Button>
                    </div>
                    <p>
                      Viewers can read and download. Editors can also replace the contents. Revoking
                      access cannot erase downloaded copies.
                    </p>
                  </form>
                )}
                {i.grants.map((g) => (
                  <div key={g.id} className="v-actions v-grant">
                    <strong>
                      {g.email} · {g.role === 'writer' ? 'Editor' : 'Viewer'}
                    </strong>
                    {action(g.role === 'writer' ? 'Make viewer' : 'Make editor', () =>
                      share(g.email, g.role === 'writer' ? 'reader' : 'writer'),
                    )}
                    {action('Revoke', () => share(g.email, null))}
                  </div>
                ))}
                {cloud && shared && (
                  <p>
                    Check inherited, group or link access directly in Drive. Revoke all sharing
                    before trashing.
                  </p>
                )}
              </details>
            )}
            {original && (
              <div className="v-stack">
                <p>
                  Protection prevents accidental changes and deletion in Dayvia. It does not encrypt
                  files or restrict edits made directly in Drive.
                </p>
                <div className="v-actions">
                  {i.locked ? (
                    <Button variant="outline" onClick={() => ask('unlock')}>
                      Remove protection
                    </Button>
                  ) : (
                    action('Protect file', () => save({ locked: true }, 'File protected.'))
                  )}
                  {can('trash') && (
                    <Button
                      variant="outline"
                      disabled={busy || !!shared}
                      onClick={() => ask('trash')}
                    >
                      <Trash2 size={15} />
                      Move to Trash
                    </Button>
                  )}
                </div>
                {shared && <p>Remove shared access before moving to Trash.</p>}
              </div>
            )}
          </>
        )}
        {busy && <p role="status">Working…</p>}
        {errorNode}
      </div>
    </Modal>
  )
}
