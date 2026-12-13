import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Props = { day: Date; current: string; onSave: (value: string) => void; onClose: () => void }
export function FocusEditor({ day, current, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const [draft, setDraft] = useState(current)
  const [error, setError] = useState('')
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    field.current?.focus()
    return () => node?.close()
  }, [])
  function submit(value: string) {
    try {
      onSave(value)
      onClose()
    } catch {
      setError(
        'Your browser could not save this focus. Free up space or allow browser storage, then try again.',
      )
    }
  }
  return (
    <dialog className="editor" ref={dialog} aria-labelledby="edit-heading" onCancel={onClose}>
      <div className="panel-head">
        <h2 id="edit-heading">{current ? 'Edit daily focus' : 'Set daily focus'}</h2>
        <Button variant="icon" onClick={onClose} aria-label="Close dialog">
          <X size={18} />
        </Button>
      </div>
      <p>{format(day, 'EEEE, d MMMM yyyy')}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (draft.trim()) submit(draft.trim())
        }}
      >
        <label htmlFor="focus-text">What would you like to focus on?</label>
        <textarea
          ref={field}
          id="focus-text"
          maxLength={180}
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="counter">{draft.length} / 180</div>
        {error && <p role="alert">{error}</p>}
        <div className="editor-actions">
          {current && (
            <button type="button" className="text-action danger" onClick={() => submit('')}>
              Clear focus
            </button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!draft.trim()} type="submit">
            Save focus
          </Button>
        </div>
      </form>
    </dialog>
  )
}
