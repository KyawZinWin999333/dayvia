import { useEffect, useRef, type ReactNode, useState } from 'react'
import { X, Inbox } from 'lucide-react'
import { Button } from './ui/button'
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog ref={ref} className="editor wide" aria-label={title} onCancel={close}>
      <div className="panel-head">
        <h2>{title}</h2>
        <Button type="button" variant="icon" aria-label="Close dialog" onClick={close}>
          <X size={18} />
        </Button>
      </div>
      {children}
    </dialog>
  )
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty-block">
      <Inbox size={24} strokeWidth={1.5} />
      <div>
        <strong>{title}</strong>
        {children && <p>{children}</p>}
      </div>
    </div>
  )
}
export function Heading({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="sub">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
export function useSubmit() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const lock = useRef(false)
  async function run(action: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return {
    busy,
    run,
    error,
    errorNode: error ? (
      <p className="error" role="alert">
        {error}
      </p>
    ) : null,
  }
}
