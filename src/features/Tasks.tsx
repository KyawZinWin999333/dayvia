import { parseCapture } from '@/domain/capture'
import { useState } from 'react'
import { format } from 'date-fns'
import { Check, Clock3, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Empty, Heading, Modal, useSubmit } from '@/components/common'
import {
  categories,
  levels,
  newTask,
  statusLabel,
  type Task,
  type Status,
  type Level,
} from '@/domain/model'
import { score, ranked, duration, localInput } from '@/domain/intelligence'
import { withImportance, suggestImportance, importanceBand } from '@/domain/importance'
import { useSession } from '@/services/session'
import { Files } from './Files'
export type OpenTask = (task?: Task) => void
export function TaskEditor({
  initial,
  close,
  onSaved,
}: {
  initial: Task
  close: () => void
  onSaved?: () => void
}) {
  const { repo, data, report, now, prefs } = useSession(),
    existing = data.tasks.some((t) => t.id === initial.id)
  const [task, update] = useState({ ...initial }),
    [sub, setSub] = useState(''),
    [remove, setRemove] = useState(false)
  const { busy, run, errorNode } = useSubmit()
  function field<K extends keyof Task>(k: K, v: Task[K]) {
    update((p) => ({ ...p, [k]: v }))
  }
  // A legacy capture can have the entire sentence saved as the title.
  // Suggest a correction against its original day, never rewrite a record on load.
  const legacy =
    existing &&
    initial.description &&
    initial.title.toLowerCase() === initial.description.trim().toLowerCase()
      ? parseCapture(initial.description, new Date(initial.created))
      : null
  const repair =
    legacy &&
    !legacy.error &&
    legacy.fields.due !== null &&
    legacy.fields.title !== initial.title &&
    task.title === initial.title &&
    task.due === initial.due
      ? legacy.fields
      : null
  const evaluated = withImportance(task)
  const suggested = suggestImportance(task)
  const automatic = task.importanceMode === 'auto'
  const priority = score(evaluated, now, prefs.thresholds)
  async function save() {
    if (
      !task.title.trim() ||
      task.title.trim().length > 240 ||
      !Number.isInteger(task.minutes) ||
      task.minutes < 1 ||
      task.minutes > 10080 ||
      (task.due !== null && !Number.isFinite(task.due))
    )
      throw Error('Check the task title, deadline and estimated duration.')
    await repo.put('tasks', {
      ...evaluated,
      title: task.title.trim(),
      category: task.category.trim() || 'Other',
      completed: task.status === 'completed' ? (task.completed ?? Date.now()) : null,
    })
    onSaved?.()
    report(existing ? 'Task updated' : 'Task added to your workspace')
    close()
  }
  return (
    <Modal title={existing ? 'Edit task' : 'New task'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run(save)
        }}
      >
        {repair && (
          <div className="capture-repair">
            <strong>Suggested correction</strong>
            <p>
              {repair.title} · {format(repair.due!, 'EEE, d MMM yyyy · h:mm a')} · {repair.category}
            </p>
            <button
              type="button"
              className="text-action"
              onClick={() =>
                update((t) => ({
                  ...t,
                  title: repair.title,
                  due: repair.due,
                  category: t.category === 'Other' ? repair.category : t.category,
                }))
              }
            >
              Use suggested details
            </button>
          </div>
        )}
        <label>
          Task title
          <input
            required
            maxLength={240}
            value={task.title}
            onChange={(e) => field('title', e.target.value)}
            autoFocus
          />
        </label>
        <div className="form-grid">
          <label>
            Deadline
            <input
              type="datetime-local"
              value={localInput(task.due)}
              onChange={(e) =>
                field('due', e.target.value ? new Date(e.target.value).getTime() : null)
              }
            />
          </label>
          <label>
            Estimate (minutes)
            <input
              type="number"
              min="1"
              max="10080"
              required
              value={task.minutes || ''}
              onChange={(e) => field('minutes', Number(e.target.value))}
            />
          </label>
        </div>
        <section className="task-analysis" aria-label="Task analysis">
          <div>
            <b>
              {importanceBand(evaluated.importance)} importance · {evaluated.importance}/100
            </b>
            <small>{automatic ? suggested.reason : 'Your saved importance rating.'}</small>
          </div>
          <div>
            <b className="capitalize">
              {priority.level} priority{!task.manual && ' · ' + priority.value + '/100'}
            </b>
            <small>
              {task.manual
                ? 'You chose this priority.'
                : 'Deadline urgency counts for 65% and importance for 35%.'}{' '}
              {task.due === null
                ? 'No deadline set.'
                : 'Due ' + format(task.due, 'EEE, d MMM · h:mm a') + '.'}
            </small>
          </div>
          <details>
            <summary>Adjust importance or priority</summary>
            <div className="form-grid">
              <label>
                Importance setting
                <select
                  value={automatic ? 'auto' : 'manual'}
                  onChange={(e) =>
                    update((t) => ({
                      ...t,
                      importanceMode: e.target.value as 'auto' | 'manual',
                      importance: evaluated.importance,
                    }))
                  }
                >
                  <option value="auto">Suggested by Dayvia</option>
                  <option value="manual">Set myself</option>
                </select>
              </label>
              <label>
                Priority setting
                <select
                  value={task.manual}
                  onChange={(e) => field('manual', e.target.value as Level | '')}
                >
                  <option value="">Automatic</option>
                  {levels.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {!automatic && (
              <label>
                My importance ({task.importance}/100)
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={task.importance}
                  onChange={(e) => field('importance', Number(e.target.value))}
                />
              </label>
            )}
          </details>
        </section>
        <details className="task-details">
          <summary>Category, project and progress</summary>
          <div className="form-grid">
            <label>
              Category
              <input
                list="categories"
                maxLength={80}
                value={task.category}
                onChange={(e) => field('category', e.target.value)}
              />
              <datalist id="categories">
                {[...new Set([...categories, ...data.tasks.map((t) => t.category)])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </datalist>
            </label>
            <label>
              Project
              <select value={task.project} onChange={(e) => field('project', e.target.value)}>
                <option value="">No project</option>
                {data.projects
                  .filter((p) => !p.archived || p.id === task.project)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={task.status}
                onChange={(e) => field('status', e.target.value as Status)}
              >
                {Object.entries(statusLabel).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Actual minutes
              <input
                type="number"
                min="0"
                max="10080"
                placeholder="Optional"
                value={task.actual ?? ''}
                onChange={(e) =>
                  field('actual', e.target.value === '' ? null : Number(e.target.value))
                }
              />
            </label>
          </div>
        </details>
        <label>
          Description & notes
          <textarea
            rows={2}
            maxLength={10000}
            value={task.description}
            onChange={(e) => field('description', e.target.value)}
          />
        </label>
        <details>
          <summary>Subtasks ({task.subtasks.length})</summary>
          {task.subtasks.map((s, i) => (
            <div key={i} className="attachment">
              <label className="check">
                <input
                  type="checkbox"
                  checked={s.done}
                  onChange={() =>
                    field(
                      'subtasks',
                      task.subtasks.map((x, j) => (j === i ? { ...x, done: !x.done } : x)),
                    )
                  }
                />
                {s.title}
              </label>
              <button
                type="button"
                aria-label={'Remove ' + s.title}
                onClick={() =>
                  field(
                    'subtasks',
                    task.subtasks.filter((_, j) => i !== j),
                  )
                }
              >
                ×
              </button>
            </div>
          ))}
          <div className="actions">
            <input
              aria-label="New subtask"
              maxLength={240}
              value={sub}
              onChange={(e) => setSub(e.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              disabled={!sub.trim() || task.subtasks.length >= 100}
              onClick={() => {
                field('subtasks', [...task.subtasks, { title: sub.trim(), done: false }])
                setSub('')
              }}
            >
              Add subtask
            </Button>
          </div>
        </details>
        {errorNode}
        <div className="editor-actions">
          {existing && (
            <button type="button" className="text-action danger" onClick={() => setRemove(!remove)}>
              Delete task
            </button>
          )}
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button disabled={busy}>{existing ? 'Save changes' : 'Add task'}</Button>
        </div>
        {remove && (
          <div className="confirm">
            <p>Delete this task? Remove its attachments first.</p>
            <Button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  if (data.files.some((f) => f.target === task.id))
                    throw Error('Remove the attachments before deleting this task.')
                  await repo.remove('tasks', task.id)
                  close()
                })
              }
            >
              Confirm delete
            </Button>
          </div>
        )}
      </form>
      {existing && <Files kind="task" target={task.id} />}
    </Modal>
  )
}
export function TaskRow({ task, open }: { task: Task; open: OpenTask }) {
  const { now, repo, report, prefs } = useSession(),
    p = score(task, now, prefs.thresholds),
    done = task.status === 'completed'
  return (
    <div className={'task-row ' + (done ? 'done' : '')}>
      <button
        className="check-task"
        aria-label={(done ? 'Reopen ' : 'Complete ') + task.title}
        onClick={() =>
          void repo
            .put('tasks', {
              ...task,
              status: done ? 'todo' : 'completed',
              completed: done ? null : Date.now(),
            })
            .catch((e) => report(String(e)))
        }
      >
        {done && <Check size={14} />}
      </button>
      <button className="row-main" onClick={() => open(task)}>
        <strong>{task.title}</strong>
        <small>
          {task.category} <span>·</span>{' '}
          {task.due ? format(task.due, 'EEE d MMM, h:mm a') : 'No deadline'} <span>·</span>{' '}
          {duration(task.minutes)}
        </small>
      </button>
      <span title={p.reason} className={'pill ' + p.level}>
        {p.level}
      </span>
    </div>
  )
}
export function Tasks({ open }: { open: OpenTask }) {
  const { data, now, prefs } = useSession()
  const [limit, show] = useState(25)
  const [query, q] = useState(''),
    [status, s] = useState('active'),
    [level, l] = useState('all'),
    [sort, so] = useState('priority')
  const ordered = [
    ...ranked(data.tasks, now, prefs.thresholds),
    ...data.tasks
      .filter((t) => t.status === 'completed')
      .sort((a, b) => (b.completed || 0) - (a.completed || 0)),
  ]
  const list = ordered.filter(
    (t) =>
      (status === 'all' ||
        (status === 'active' ? t.status !== 'completed' : t.status === status)) &&
      (level === 'all' || score(t, now, prefs.thresholds).level === level) &&
      (t.title + ' ' + t.category + ' ' + t.description)
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  if (sort === 'deadline') list.sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity))
  if (sort === 'duration') list.sort((a, b) => a.minutes - b.minutes)
  return (
    <>
      <Heading
        title="My Tasks"
        subtitle="Manage deadlines, priorities and progress."
        action={
          <Button onClick={() => open(newTask())}>
            <Plus size={16} />
            New task
          </Button>
        }
      />
      <section className="panel">
        <div className="toolbar">
          <label className="searchbox">
            <Search size={16} />
            <input
              aria-label="Search tasks"
              placeholder="Search tasks or categories"
              value={query}
              onChange={(e) => q(e.target.value)}
            />
          </label>
          <select aria-label="Filter status" value={status} onChange={(e) => s(e.target.value)}>
            <option value="active">Open tasks</option>
            <option value="all">All statuses</option>
            {Object.entries(statusLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select aria-label="Filter priority" value={level} onChange={(e) => l(e.target.value)}>
            <option value="all">All priorities</option>
            {levels.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select aria-label="Sort tasks" value={sort} onChange={(e) => so(e.target.value)}>
            <option value="priority">Priority order</option>
            <option value="deadline">Earliest deadline</option>
            <option value="duration">Shortest first</option>
          </select>
        </div>
        {list.slice(0, limit).map((t) => (
          <TaskRow key={t.id} task={t} open={open} />
        ))}
        {list.length > limit && (
          <Button variant="outline" onClick={() => show(limit + 25)}>
            Show 25 more tasks
          </Button>
        )}
        {!list.length && (
          <Empty title={data.tasks.length ? 'No matching tasks' : 'Your task list is empty'}>
            {data.tasks.length
              ? 'Try another filter or search term.'
              : 'Add a task with a deadline and a time estimate to plan it.'}
          </Empty>
        )}
      </section>
    </>
  )
}
export function DueLabel({ time }: { time: number }) {
  return (
    <span className="inline-icon">
      <Clock3 size={13} />
      {format(time, 'EEE, d MMM · h:mm a')}
    </span>
  )
}
