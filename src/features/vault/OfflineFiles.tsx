import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { localVault } from './local'
import { download, type Item } from './model'
import { useSubmit } from '@/components/common'
// Keep a cached signed-in session useful without enabling offline cloud writes.
export function OfflineFiles({ uid }: { uid: string }) {
  const [files, set] = useState<Item[]>([]),
    [status, message] = useState('Opening saved files…')
  const { run, errorNode } = useSubmit()
  useEffect(() => {
    let live = true
    void localVault(uid)
      .list()
      .then((rows) => {
        if (!live) return
        const available = rows.filter((i) => !i.trash)
        set(available)
        message(available.length ? 'Saved on this browser' : 'No offline files saved here.')
      })
      .catch(() => message('Browser storage is unavailable.'))
    return () => {
      live = false
    }
  }, [uid])
  return (
    <main className="gate">
      <h1>Dayvia Vault</h1>
      <p>Offline · {status}</p>
      {files.map((i) => (
        <Button
          variant="outline"
          key={i.id}
          onClick={() =>
            void run(async () => download((await localVault(uid).read(i)).blob, i.name))
          }
        >
          Download {i.name}
        </Button>
      ))}
      {errorNode}
      <Button onClick={() => location.reload()}>Reconnect</Button>
    </main>
  )
}
