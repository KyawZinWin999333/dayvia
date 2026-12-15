import { useRef, useState, useEffect } from 'react'
import { Download, Eye, Paperclip, Trash2 } from 'lucide-react'
import { useSession } from '@/services/session'
import { id, type Attachment } from '@/domain/model'
import { Modal, useSubmit } from '@/components/common'
const types = [
  'application/pdf',
  'text/plain',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]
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
  teamId?: string,
) {
  if (sampleBlobs) {
    if (action === 'get') return sampleBlobs.get(key)
    if (action === 'delete') sampleBlobs.delete(key)
    else if (file) sampleBlobs.set(key, file)
    return
  }
  if (!uid) return localFile(action, key, file)
  const [{ bucket }, s] = await Promise.all([
    import('@/services/firebase'),
    import('firebase/storage'),
  ])
  if (!bucket)
    throw Error('Configure a Firebase Storage bucket to use attachments in this workspace.')
  const ref = s.ref(bucket, (teamId ? 'teams/' + teamId : 'users/' + uid) + '/files/' + key)
  if (action === 'put') {
    await s.uploadBytes(ref, file!, { contentType: file!.type })
    return
  }
  if (action === 'delete') {
    try {
      await s.deleteObject(ref)
    } catch (e) {
      if ((e as { code?: string }).code !== 'storage/object-not-found') throw e
    }
    return
  }
  return s.getBlob(ref, 5242880)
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
  async function upload(file: File) {
    if (readOnly) return
    if (!types.includes(file.type) || !file.size || file.size > 5242880)
      throw Error('Choose a PDF, JPG, PNG, WebP, TXT, DOCX or PPTX file up to 5 MB.')
    const meta: Attachment = {
      id: id(),
      kind,
      target,
      name: file.name,
      type: file.type,
      size: file.size,
      created: Date.now(),
    }
    await blobOperation(identity?.uid, 'put', meta.id, file, sampleBlobs, teamId)
    try {
      if (teamId) await (await import('@/services/teams')).attach(teamId, meta)
      else await repo.put('files', meta)
    } catch (e) {
      await blobOperation(identity?.uid, 'delete', meta.id, undefined, sampleBlobs, teamId)
      throw e
    }
  }
  async function open(f: Attachment, download: boolean) {
    const blob = await blobOperation(identity?.uid, 'get', f.id, undefined, sampleBlobs, teamId)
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
            onClick={() => input.current?.click()}
          >
            <Paperclip size={14} /> Attach file
          </button>
        )}
      </div>
      <input
        hidden
        type="file"
        ref={input}
        accept={types.join(',')}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void run(() => upload(f))
        }}
      />
      {rows.length === 0 && <small>PDF, images, TXT, DOCX or PPTX · 5 MB per file</small>}
      {rows.map((f) => (
        <div className="attachment" key={f.id}>
          <span>{f.name}</span>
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
              aria-label={'Delete ' + f.name}
              onClick={() =>
                void run(async () => {
                  await blobOperation(identity?.uid, 'delete', f.id, undefined, sampleBlobs, teamId)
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
