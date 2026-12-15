import { fileAccept, selectedDocument } from './vault/model'
import { useDrive } from './vault/Connection'
import { driveLink } from './vault/drive'
import { useRef, useState, useEffect } from 'react'
import { Download, Eye, Paperclip, Trash2 } from 'lucide-react'
import { useSession } from '@/services/session'
import { id, type Attachment } from '@/domain/model'
import { Modal, useSubmit } from '@/components/common'
async function localFile(action: 'get' | 'put' | 'delete', key: string, file?: Blob) {
  const db = await new Promise<IDBDatabase>((ok, bad) => {
    const req = indexedDB.open('dayvia-attachments', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('blobs')
    req.onsuccess = () => ok(req.result)
    req.onerror = () => bad(req.error)
  })
  try {
    return await new Promise<Blob | undefined>((ok, bad) => {
      const tx = db.transaction('blobs', action === 'get' ? 'readonly' : 'readwrite'),
        store = tx.objectStore('blobs')
      const op =
        action === 'get'
          ? store.get(key)
          : action === 'put'
            ? store.put(file, key)
            : store.delete(key)
      tx.oncomplete = () => ok(op.result instanceof Blob ? op.result : undefined)
      tx.onerror = () => bad(tx.error)
      tx.onabort = () => bad(tx.error || new Error('File operation cancelled.'))
    })
  } finally {
    db.close()
  }
}
export async function blobOperation(
  uid: string | undefined,
  action: 'get' | 'put' | 'delete',
  key: string,
  file?: File,
  sampleBlobs?: Map<string, Blob>,
) {
  if (sampleBlobs) {
    if (action === 'get') return sampleBlobs.get(key)
    if (action === 'delete') sampleBlobs.delete(key)
    else if (file) sampleBlobs.set(key, file)
    return
  }
  return localFile(action, uid ? uid + ':' + key : key, file)
}
export function Files({
  target,
  kind,
  shared,
  readOnly = false,
}: {
  target: string
  kind: 'project' | 'task'
  shared?: Attachment[]
  readOnly?: boolean
}) {
  const { drive, connect } = useDrive()
  const { data, identity, repo, sampleBlobs } = useSession(),
    input = useRef<HTMLInputElement>(null),
    { run, busy, errorNode } = useSubmit()
  const [preview, setPreview] = useState<{ url: string; file: Attachment } | null>(null)
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url)
    },
    [preview],
  )
  const teamId = shared ? target : undefined
  const rows = shared ?? data.files.filter((f) => f.kind === kind && f.target === target)
  async function upload(selection: File) {
    if (readOnly) return
    const file = selectedDocument(selection)
    const meta: Attachment = {
      id: id(),
      kind,
      target,
      name: file.name,
      type: file.type,
      size: file.size,
      created: Date.now(),
    }
    if (identity) {
      if (!drive) throw Error('Connect Drive in Vault before attaching a file.')
      meta.driveId = (
        await drive.upload(
          file,
          teamId ? 'Shared projects' : kind === 'task' ? 'Tasks' : 'Projects',
        )
      ).id
    } else await blobOperation(undefined, 'put', meta.id, file, sampleBlobs)
    try {
      if (teamId) await (await import('@/services/teams')).attach(teamId, meta)
      else await repo.put('files', meta)
    } catch (e) {
      if (meta.driveId) throw Error('Saved to Drive but could not attach. Find the file in Vault.')
      await blobOperation(undefined, 'delete', meta.id, undefined, sampleBlobs)
      throw e
    }
  }
  async function open(f: Attachment, download: boolean) {
    if (identity && !f.driveId) throw Error('Legacy cloud file. Reattach the original using Drive.')
    if (f.driveId && !drive)
      throw Error('Connect Drive in Vault, or open the file directly in Drive.')
    const blob = f.driveId
      ? await drive!.content(await drive!.get(f.driveId))
      : await blobOperation(undefined, 'get', f.id, undefined, sampleBlobs)
    if (!blob) throw Error('File contents are unavailable.')
    const url = URL.createObjectURL(blob)
    if (download) {
      const a = document.createElement('a')
      a.href = url
      a.download = f.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    } else setPreview({ url, file: f })
  }
  return (
    <div className="attachments">
      <div className="panel-head">
        <strong>Attachments</strong>
        {!readOnly && (
          <button
            type="button"
            className="text-action"
            disabled={busy}
            onClick={() => (identity && !drive ? connect() : input.current?.click())}
          >
            <Paperclip size={14} /> {identity && !drive ? 'Connect Drive' : 'Attach file'}
          </button>
        )}
      </div>
      <input
        hidden
        type="file"
        ref={input}
        accept={fileAccept}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void run(() => upload(f))
        }}
      />
      {identity && (
        <small>
          Files are kept in Drive. Removing an attachment keeps the original in Vault.{' '}
          {teamId
            ? 'Share and revoke separately in Vault. Board membership does not change Drive access.'
            : ''}
        </small>
      )}
      {rows.length === 0 && (
        <small>PDF, images, TXT, CSV, DOCX, PPTX or XLSX · 5 MB per file</small>
      )}
      {rows.map((f) => (
        <div className="attachment" key={f.id}>
          <span>
            {f.driveId && /^[\w-]+$/.test(f.driveId) ? (
              <a
                className="text-action"
                href={driveLink(f.driveId)}
                target="_blank"
                rel="noreferrer"
              >
                {f.name} ↗
              </a>
            ) : (
              f.name
            )}
          </span>
          {(f.type.startsWith('image/') || ['application/pdf', 'text/plain'].includes(f.type)) && (
            <button
              type="button"
              aria-label={'Preview ' + f.name}
              onClick={() => void run(() => open(f, false))}
            >
              <Eye size={16} />
            </button>
          )}
          <button
            type="button"
            aria-label={'Download ' + f.name}
            onClick={() => void run(() => open(f, true))}
          >
            <Download size={16} />
          </button>
          {!readOnly && (
            <button
              type="button"
              disabled={busy}
              aria-label={(identity ? 'Detach ' : 'Delete ') + f.name}
              onClick={() =>
                void run(async () => {
                  if (
                    !window.confirm(
                      identity
                        ? 'Detach this file? The Drive file and permissions will stay unchanged.'
                        : 'Delete this attachment from the browser?',
                    )
                  )
                    return
                  if (!identity)
                    await blobOperation(undefined, 'delete', f.id, undefined, sampleBlobs)
                  if (teamId) await (await import('@/services/teams')).detach(teamId, f.id)
                  else await repo.remove('files', f.id)
                })
              }
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      ))}
      {errorNode}
      {preview && (
        <Modal title={preview.file.name} close={() => setPreview(null)}>
          {preview.file.type.startsWith('image/') ? (
            <img src={preview.url} alt={preview.file.name} />
          ) : (
            <iframe
              title={preview.file.name}
              src={preview.url}
              className="file-preview"
              sandbox=""
            />
          )}
        </Modal>
      )}
    </div>
  )
}
