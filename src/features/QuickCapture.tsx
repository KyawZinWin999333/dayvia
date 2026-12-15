import { useState } from 'react'
import { format } from 'date-fns'
import { Check, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSubmit } from '@/components/common'
import { newTask, type Task } from '@/domain/model'
import { quickParse, score, duration } from '@/domain/intelligence'
import { withImportance, importanceBand, suggestImportance } from '@/domain/importance'
import { useSession } from '@/services/session'
import type { OpenTask } from './Tasks'

export function QuickCapture({ open }: { open: OpenTask }) {
  const { repo, data, now, prefs } = useSession()
  const [text, setText] = useState('')
  const [added, setAdded] = useState<string | null>(null)
  const { run, busy, errorNode } = useSubmit()
  const recent = data.tasks.find((t) => t.id === added)
  async function addTask() {
    const sentence = text.trim()
    if (!sentence) return
    const parsed = quickParse(sentence)
    if (parsed.title.length > 240) throw Error('Shorten the task title to 240 characters.')
    if (/\b\d{4}-\d{2}-\d{2}\b/.test(sentence) && parsed.due === null)
      throw Error('Check the date. Use a valid date such as 2027-01-31.')
    const task: Task = withImportance({ ...newTask(), ...parsed, description: sentence })
    await repo.put('tasks', task)
    setAdded(task.id)
    setText('')
  }
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run(addTask)
        }}
      >
        <input
          aria-label="Describe a task"
          maxLength={500}
          placeholder="Finish ML assignment by Friday at 1 pm, 90 minutes"
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
        />
        <Button disabled={!text.trim() || busy}>
          <Plus size={16} />
          {busy ? 'Adding…' : 'Add task'}
        </Button>
      </form>
      {errorNode}
      {recent ? (
        <div className="capture-receipt" role="status">
          <Check size={16} />
          <span>
            <b>Added {recent.title}</b>
            <small>
              {recent.due === null ? 'No deadline' : format(recent.due, 'EEE, d MMM · h:mm a')} ·{' '}
              {duration(recent.minutes)} · {importanceBand(recent.importance)} importance ·{' '}
              {score(recent, now, prefs.thresholds).level} priority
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
          Type a task in one sentence. Include a deadline and time estimate if you know them.
        </small>
      )}
    </>
  )
}
