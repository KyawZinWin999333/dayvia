import { createPortal } from 'react-dom'
import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { CalendarDays, Check, Clock3, Flag, Plus, PencilLine, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSubmit } from '@/components/common'
import { newTask, type Task } from '@/domain/model'
import { parseCapture } from '@/domain/capture'
import { score, duration } from '@/domain/intelligence'
import { withImportance, importanceBand, suggestImportance } from '@/domain/importance'
import { useSession } from '@/services/session'
import { TaskEditor, type OpenTask } from './Tasks'

export function QuickCapture({ open }: { open: OpenTask }) {
  const { repo, data, now, prefs } = useSession()
  const [text, setText] = useState('')
  const [added, setAdded] = useState<string | null>(null)
  const [editing, edit] = useState<Task | null>(null)
  const [attempt, track] = useState('')
  const { run, busy, errorNode } = useSubmit()
  const sentence = text.trim()
  const recent = data.tasks.find((t) => t.id === added)
  const capture = useMemo(() => parseCapture(sentence, new Date(now)), [sentence, now])
  const draft = useMemo(
    () => withImportance({ ...newTask(), ...capture.fields, description: sentence }),
    [capture, sentence],
  )
  const priority = score(draft, now, prefs.thresholds)
  function saved(id: string) {
    setAdded(id)
    setText('')
    track('')
  }
  async function addTask() {
    if (!sentence || capture.error) return
    track(sentence)
    const task = { ...draft, created: Date.now() }
    await repo.put('tasks', task)
    saved(task.id)
  }
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run(addTask)
        }}
      >
        <textarea
          rows={1}
          className="capture-sentence"
          enterKeyHint="done"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
              e.preventDefault()
              if (sentence && !capture.error && !busy) e.currentTarget.form?.requestSubmit()
            }
          }}
          aria-label="Describe a task"
          maxLength={500}
          placeholder="Finish ML assignment by Friday at 1 pm, 90 minutes"
          value={text}
          disabled={busy}
          onChange={(e) => {
            setText(e.target.value)
            track('')
            setAdded(null)
          }}
        />
        <Button disabled={!sentence || busy || !!capture.error}>
          <Plus size={16} />
          {busy ? 'Adding…' : 'Add task'}
        </Button>
      </form>
      {attempt && attempt === sentence && errorNode}
      {sentence ? (
        <section className="capture-draft" aria-label="Task preview">
          <div className="capture-head">
            <strong>{draft.title || 'Name your task'}</strong>
            <button
              type="button"
              className="text-action"
              disabled={busy}
              onClick={() =>
                edit({
                  ...draft,
                  created: Date.now(),
                  minutes:
                    draft.minutes > 0 && draft.minutes <= 10080 && Number.isInteger(draft.minutes)
                      ? draft.minutes
                      : 45,
                  due: capture.error ? null : draft.due,
                })
              }
            >
              <PencilLine size={15} />
              Edit details
            </button>
          </div>
          {capture.error ? (
            <div className="capture-warning" role="status">
              <TriangleAlert size={16} />
              {capture.error}
            </div>
          ) : (
            <>
              <div className="capture-facts" aria-live="polite">
                <span>
                  <CalendarDays size={16} />
                  {draft.due === null
                    ? 'No deadline'
                    : format(draft.due, 'EEE, d MMM yyyy · h:mm a')}
                  {capture.defaultTime && <em>Default time</em>}
                </span>
                <span>
                  <Clock3 size={16} />
                  {duration(draft.minutes)}
                  {capture.defaultEstimate && <em>Default estimate</em>}
                </span>
              </div>
              <div className="capture-meta">
                <span>{draft.category}</span>
                <span>
                  {importanceBand(draft.importance)} importance · {draft.importance}/100
                </span>
                <span>
                  <Flag size={14} />
                  {priority.level[0].toUpperCase() + priority.level.slice(1)} priority
                  {draft.manual ? ' (manual)' : ''}
                </span>
              </div>
              {capture.notes.map((note) => (
                <small key={note}>{note}</small>
              ))}
            </>
          )}
        </section>
      ) : recent ? (
        <div className="capture-receipt" role="status">
          <Check size={16} />
          <span>
            <b>Added {recent.title}</b>
            <small>
              {recent.due === null ? 'No deadline' : format(recent.due, 'EEE, d MMM yyyy · h:mm a')}{' '}
              · {duration(recent.minutes)} · {recent.category} · {importanceBand(recent.importance)}{' '}
              importance · {score(recent, now, prefs.thresholds).level} priority
            </small>
          </span>
          <button type="button" className="text-action" onClick={() => open(recent)}>
            Edit task
          </button>
          <details className="receipt-reasons">
            <summary>Why this priority?</summary>
            <small>
              {recent.importanceMode === 'auto'
                ? suggestImportance(recent).reason
                : 'Using your saved importance rating.'}{' '}
              {score(recent, now, prefs.thresholds).reason}
            </small>
          </details>
        </div>
      ) : (
        <small>
          Write one task in your own words. Check the date and estimate before adding it.
        </small>
      )}
      {editing &&
        createPortal(
          <TaskEditor
            initial={editing}
            close={() => edit(null)}
            onSaved={() => saved(editing.id)}
          />,
          document.body,
        )}
    </>
  )
}
