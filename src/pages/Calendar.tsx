import { useState } from 'react'
import {
  addDays,
  addMonths,
  addWeeks,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { MonthCalendar } from '@/components/MonthCalendar'
import { Empty, Heading, Modal, useSubmit } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useSession } from '@/services/session'
import { id, projectFinished, type FixedEvent } from '@/domain/model'
import { dayKey, localInput, overlap } from '@/domain/intelligence'
import type { OpenTask } from '@/features/Tasks'
export function Calendar({ open }: { open: OpenTask }) {
  const { data, now } = useSession(),
    [date, setDate] = useState(new Date(now)),
    [view, setView] = useState('Month'),
    [editing, edit] = useState<FixedEvent | null>(null)
  const key = dayKey(date)
  const entries: Record<string, string> = {}
  const items: {
    id: string
    title: string
    start: number
    end: number
    kind: string
    action?: () => void
  }[] = []
  for (const t of data.tasks)
    if (t.due !== null)
      items.push({
        id: t.id,
        title: t.title,
        start: t.due,
        end: t.due + 1,
        kind: 'Deadline',
        action: () => open(t),
      })
  for (const e of data.events) items.push({ ...e, kind: 'Fixed event', action: () => edit(e) })
  for (const plan of data.plans)
    for (const [i, s] of plan.slots.entries()) {
      const task = data.tasks.find((t) => t.id === s.task)
      items.push({
        id: plan.id + i,
        title: task?.title || s.title,
        start: s.start,
        end: s.end,
        kind: 'Focus session',
        action: task ? () => open(task) : undefined,
      })
    }
  for (const p of data.projects)
    if (p.due && !p.archived && !projectFinished(p, data.tasks))
      items.push({
        id: p.id,
        title: p.title,
        start: p.due,
        end: p.due + 1,
        kind: 'Project deadline',
      })
  for (const p of data.projects.filter((p) => !p.archived))
    for (const m of p.milestones || [])
      if (!m.done)
        items.push({
          id: m.id,
          title: p.title + ' · ' + m.title,
          start: m.due,
          end: m.due + 1,
          kind: 'Milestone',
        })
  for (const item of items) entries[dayKey(item.start)] = 'Activity'
  const begin = view === 'Week' ? startOfWeek(date, { weekStartsOn: 1 }) : startOfDay(date)
  const end = view === 'Week' ? addWeeks(begin, 1) : addDays(begin, 1)
  const visible = items
    .filter((e) => e.start < +end && e.end > +begin)
    .sort((a, b) => a.start - b.start)
  const advance = (n: number) =>
    setDate(
      view === 'Month'
        ? addMonths(date, n)
        : view === 'Week'
          ? addWeeks(date, n)
          : addDays(date, n),
    )
  function newEvent() {
    const start = new Date(key + 'T09:00').getTime()
    edit({ id: id(), title: '', start, end: start + 3600000 })
  }
  return (
    <>
      <Heading
        title="Calendar"
        subtitle="Deadlines, fixed events and accepted focus sessions."
        action={
          <Button onClick={newEvent}>
            <Plus size={16} />
            Fixed event
          </Button>
        }
      />
      <div className="calendar-layout">
        <div className="stack">
          <div className="segment">
            {['Day', 'Week', 'Month'].map((v) => (
              <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
                {v}
              </button>
            ))}
          </div>
          {view === 'Month' ? (
            <MonthCalendar
              month={startOfMonth(date)}
              selected={date}
              entries={entries}
              onSelect={setDate}
              onMonth={setDate}
            />
          ) : (
            <section className="panel">
              <div className="panel-head">
                <Button variant="icon" aria-label="Previous period" onClick={() => advance(-1)}>
                  <ChevronLeft />
                </Button>
                <h2>{format(begin, 'd MMMM yyyy')}</h2>
                <Button variant="icon" aria-label="Next period" onClick={() => advance(1)}>
                  <ChevronRight />
                </Button>
              </div>
              <button className="text-action" onClick={() => setDate(new Date())}>
                Today
              </button>
            </section>
          )}
        </div>
        <section className="panel">
          <h2>{view === 'Week' ? 'Agenda for the week' : format(date, 'EEEE, d MMMM')}</h2>
          {visible.map((item) => (
            <div key={item.kind + item.id} className="list-item">
              <small>
                {item.kind} · {format(item.start, 'EEE HH:mm')}
                {item.end - item.start > 1 ? ' – ' + format(item.end, 'HH:mm') : ''}
              </small>
              {item.action ? (
                <button className="plain-title" onClick={item.action}>
                  {item.title}
                </button>
              ) : (
                <strong>{item.title}</strong>
              )}
            </div>
          ))}
          {!visible.length && (
            <Empty title="Nothing scheduled">
              Add a fixed event or accept a plan to see it here.
            </Empty>
          )}
        </section>
      </div>
      {editing && <EventEditor initial={editing} close={() => edit(null)} />}
    </>
  )
}
function EventEditor({ initial, close }: { initial: FixedEvent; close: () => void }) {
  const { repo, data } = useSession(),
    [event, set] = useState(initial),
    [remove, confirm] = useState(false),
    { run, errorNode, busy } = useSubmit()
  return (
    <Modal title={initial.title ? 'Edit fixed event' : 'New fixed event'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run(async () => {
            if (
              !event.title.trim() ||
              !Number.isFinite(event.start) ||
              !Number.isFinite(event.end) ||
              event.end <= event.start
            )
              throw Error('Enter a title and an end after the start.')
            if (data.events.some((other) => other.id !== event.id && overlap(other, event)))
              throw Error('This overlaps another fixed event.')
            await repo.put('events', { ...event, title: event.title.trim() })
            close()
          })
        }}
      >
        <label>
          Event title
          <input
            required
            maxLength={240}
            value={event.title}
            onChange={(e) => set({ ...event, title: e.target.value })}
          />
        </label>
        <div className="form-grid">
          {(['start', 'end'] as const).map((k) => (
            <label key={k} className="capitalize">
              {k}
              <input
                required
                type="datetime-local"
                value={Number.isFinite(event[k]) ? localInput(event[k]) : ''}
                onChange={(e) => set({ ...event, [k]: new Date(e.target.value).getTime() })}
              />
            </label>
          ))}
        </div>
        {data.plans.some((p) => p.slots.some((s) => overlap(s, event))) && (
          <p className="callout">
            This event overlaps a saved focus session. Review that day in Smart Planner after
            saving.
          </p>
        )}
        {errorNode}
        <div className="editor-actions">
          {initial.title && (
            <button type="button" className="text-action danger" onClick={() => confirm(true)}>
              Delete event
            </button>
          )}
          <Button disabled={busy}>Save event</Button>
        </div>
        {remove && (
          <Button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await repo.remove('events', event.id)
                close()
              })
            }
          >
            Confirm delete
          </Button>
        )}
      </form>
    </Modal>
  )
}
