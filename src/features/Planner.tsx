import { useState } from 'react'
import { addDays, format } from 'date-fns'
import { CalendarClock, RefreshCw, Timer, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Empty, Heading, useSubmit } from '@/components/common'
import {
  dayKey,
  atTime,
  clockText,
  duration,
  generate,
  minute,
  score,
  validateSlots,
} from '@/domain/intelligence'
import { id, type Slot } from '@/domain/model'
import { useSession } from '@/services/session'
export function Planner() {
  const { data, prefs, now, repo, report, mode } = useSession()
  const [day, select] = useState(() => dayKey(mode === 'Sample' ? addDays(now, 1) : now))
  const [draft, setDraft] = useState<{
    slots: Slot[]
    base: string
    revision: string
    recovery: boolean
  } | null>(null)
  const { run, busy, errorNode } = useSubmit()
  const saved = data.plans.find((p) => p.id === day),
    activeTasks = new Map(data.tasks.map((t) => [t.id, t]))
  const locked = (saved?.slots || []).filter((s) => activeTasks.get(s.task)?.status === 'completed')
  const other = data.plans.filter((p) => p.id !== day).flatMap((p) => p.slots)
  const suggestion = generate({
    day,
    tasks: data.tasks,
    events: data.events,
    prefs,
    now,
    preserved: locked,
    otherSlots: other,
  })
  const base = JSON.stringify([data.tasks, data.events, prefs, other, saved?.revision])
  const stale = !!draft && draft.base !== base
  const isLocked = (s: Slot) =>
    locked.some((v) => v.task === s.task && v.start === s.start && v.end === s.end)
  const slots = draft?.slots ?? saved?.slots ?? []
  function propose(recovery: boolean) {
    setDraft({ slots: suggestion.slots, base, revision: saved?.revision || '', recovery })
  }
  function recoveryReason(old: Slot) {
    const task = activeTasks.get(old.task)
    if (!task) return 'The original task was removed.'
    if (old.start < now) return 'The original start time has passed.'
    if (task.due !== null && task.due < old.end)
      return 'The original session would finish after the deadline.'
    if (data.events.some((e) => e.start < old.end && e.end > old.start))
      return 'A fixed event takes this time.'
    return 'Recalculated from priority, working hours and remaining work.'
  }
  function changeTime(index: number, v: string) {
    if (!draft || !v) return
    setDraft({
      ...draft,
      slots: draft.slots.map((s, i) => {
        if (i !== index) return s
        const start = atTime(day, v)
        return { ...s, start, end: start + s.end - s.start }
      }),
    })
  }
  const fixed = data.events
    .filter((e) => e.start < atTime(day, '23:59') + minute && e.end > atTime(day, '00:00'))
    .sort((a, b) => a.start - b.start)
  return (
    <>
      <Heading
        title="Smart Planner"
        subtitle="Review a realistic schedule around your deadlines and fixed events."
        action={
          <input
            aria-label="Planning date"
            type="date"
            value={day}
            onChange={(e) => {
              if (e.target.value) {
                select(e.target.value)
                setDraft(null)
              }
            }}
          />
        }
      />
      <div className="planner-layout">
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Daily schedule</p>
                <h2>{format(new Date(day + 'T12:00'), 'EEEE, d MMMM')}</h2>
              </div>
              <span className="pill neutral">
                {draft ? 'Draft' : saved ? 'Saved' : 'Unplanned'}
              </span>
            </div>
            <div className="actions pad">
              <Button onClick={() => propose(false)}>
                <CalendarClock size={16} />
                {draft ? 'Regenerate draft' : 'Generate plan'}
              </Button>
              {saved && (
                <Button variant="outline" onClick={() => propose(true)}>
                  <RefreshCw size={15} />
                  Replan my day
                </Button>
              )}
            </div>
            {draft && (
              <p className="callout">
                {draft.recovery
                  ? 'Replanning the remaining hours. Completed sessions stay in place.'
                  : 'Review the suggested times before saving.'}
              </p>
            )}
            {stale && (
              <p className="error">
                Your workspace changed. Regenerate this draft before accepting it.
              </p>
            )}
            {!slots.length && (
              <Empty title={draft ? 'No sessions fit this date' : 'No scheduled sessions'}>
                {draft
                  ? 'Check the unscheduled list, working hours and deadlines.'
                  : 'Generate a draft from your open tasks.'}
              </Empty>
            )}
            {slots.map((s, i) => {
              const t = activeTasks.get(s.task),
                old = saved?.slots.find(
                  (x) => x.task === s.task && x.start === s.start && x.end === s.end,
                )
              return (
                <div className="session-row" key={s.task + '-' + i}>
                  <div className="time">
                    {draft && !isLocked(s) ? (
                      <input
                        type="time"
                        aria-label={'Start time for ' + s.title}
                        value={clockText(s.start)}
                        onChange={(e) => changeTime(i, e.target.value)}
                      />
                    ) : (
                      clockText(s.start)
                    )}
                    <small>{clockText(s.end)}</small>
                  </div>
                  <div>
                    <strong>{t?.title || s.title}</strong>
                    <small>
                      {duration((s.end - s.start) / minute)} ·{' '}
                      {isLocked(s)
                        ? 'Completed'
                        : t
                          ? score(t, now, prefs.thresholds).level
                          : 'Removed task'}
                      {t?.due ? ' · Due ' + format(t.due, 'd MMM HH:mm') : ''}
                    </small>
                    {draft && (
                      <small>
                        {old
                          ? 'Retained from saved plan'
                          : draft.recovery
                            ? 'Moved into a remaining free interval'
                            : 'Fits available time in priority order'}
                      </small>
                    )}
                  </div>
                  {draft && !isLocked(s) && (
                    <button
                      aria-label={'Remove session ' + s.title}
                      onClick={() => setDraft({ ...draft, slots: slots.filter((_, j) => j !== i) })}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              )
            })}
            {draft && (
              <>
                <div className="actions pad">
                  <Button
                    disabled={busy || stale}
                    onClick={() =>
                      void run(async () => {
                        const bad = validateSlots(
                          draft.slots,
                          data.tasks,
                          data.events,
                          day,
                          prefs,
                          Date.now(),
                          locked,
                        )
                        if (bad) throw Error(bad)
                        await repo.savePlan(
                          { id: day, slots: draft.slots, revision: id(), savedAt: Date.now() },
                          draft.revision,
                        )
                        setDraft(null)
                        report('Daily plan saved')
                      })
                    }
                  >
                    Accept & save plan
                  </Button>
                  <Button variant="outline" onClick={() => setDraft(null)}>
                    Discard draft
                  </Button>
                </div>
                {draft.recovery && saved && (
                  <div className="sub">
                    {saved.slots
                      .filter(
                        (old) =>
                          !slots.some(
                            (s) =>
                              s.task === old.task && s.start === old.start && s.end === old.end,
                          ),
                      )
                      .map((old, i) => (
                        <p key={i}>
                          {old.title} · {clockText(old.start)} →{' '}
                          {slots
                            .filter((s) => s.task === old.task)
                            .map((s) => clockText(s.start))
                            .join(', ') || 'Unscheduled'}
                          . {recoveryReason(old)}
                        </p>
                      ))}
                  </div>
                )}
              </>
            )}
            {errorNode}
          </section>
          {draft && (
            <section className="panel">
              <h2>Unscheduled work</h2>
              {data.tasks
                .filter((t) => t.status !== 'completed')
                .map((t) => {
                  const otherMins = other
                    .filter(
                      (s) =>
                        s.task === t.id && s.start >= now && (t.due === null || s.end <= t.due),
                    )
                    .reduce((n, s) => n + (s.end - s.start) / minute, 0)
                  const left = Math.max(
                    0,
                    t.minutes -
                      (t.actual || 0) -
                      otherMins -
                      slots
                        .filter((s) => s.task === t.id)
                        .reduce((n, s) => n + (s.end - s.start) / minute, 0),
                  )
                  return left > 0 ? (
                    <div className="list-item" key={t.id}>
                      <strong>{t.title}</strong>
                      <small>
                        {duration(left)} remaining ·{' '}
                        {suggestion.remaining.find((x) => x.task === t.id)?.reason ||
                          'Session removed from draft'}
                      </small>
                    </div>
                  ) : null
                })}
              {!data.tasks.some((t) => t.status !== 'completed') && (
                <p className="sub">No open tasks.</p>
              )}
            </section>
          )}
        </div>
        <div className="stack">
          <section className="panel">
            <div className="section-title">
              <Timer size={18} />
              <h2>Workload capacity</h2>
            </div>
            <strong className="big-stat">{suggestion.load.label}</strong>
            <div className="meter">
              <i style={{ width: Math.min(100, suggestion.load.ratio * 100) + '%' }} />
            </div>
            <p>
              {duration(suggestion.demand)} in the open queue · {duration(suggestion.available)}{' '}
              available
            </p>
            {suggestion.load.excess > 0 && (
              <small>
                Move {duration(suggestion.load.excess)} to another day or review the estimates.
              </small>
            )}
            <Link to="/settings" className="text-action">
              Edit working hours
            </Link>
          </section>
          <section className="panel">
            <h2>Fixed events</h2>
            {fixed.map((e) => (
              <div className="list-item" key={e.id}>
                <strong>{e.title}</strong>
                <small>
                  {format(e.start, 'd MMM HH:mm')} – {format(e.end, 'd MMM HH:mm')}
                </small>
              </div>
            ))}
            {!fixed.length && <p className="sub">No fixed events on this date.</p>}
            <Link to="/calendar" className="text-action">
              Open calendar
            </Link>
          </section>
        </div>
      </div>
    </>
  )
}
