import { useState } from 'react'
import { addDays, format, isSameDay, startOfDay, subDays } from 'date-fns'
import {
  Activity,
  CalendarCheck,
  CheckCheck,
  Clock3,
  Flag,
  Folder,
  Layers,
  ListChecks,
  Sparkles,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Empty, Heading } from '@/components/common'
import { useSession } from '@/services/session'
import { dailyCounts, dayKey, duration, generate, ranked, score } from '@/domain/intelligence'
import { projectFinished, levels, type Task } from '@/domain/model'
import { QuickCapture } from '@/features/QuickCapture'
import { TaskRow, type OpenTask } from '@/features/Tasks'
export function Overview({ open }: { open: OpenTask }) {
  const { data, now, prefs, mode, switchSample } = useSession()
  const counts = dailyCounts(data.tasks, now),
    order = ranked(data.tasks, now, prefs.thresholds),
    queue = order.slice(0, 3)
  const upcoming = order
    .filter((t) => t.due !== null && t.due >= now && t.due < +addDays(now, 7))
    .sort((a, b) => a.due! - b.due!)
  const personal = data.projects.filter((p) => !p.archived)
  const projects = personal.filter((p) => !projectFinished(p, data.tasks))
  const finished = personal.length - projects.length
  const saved = data.plans.find((p) => p.id === dayKey(now))
  const plan = generate({
    day: dayKey(now),
    tasks: data.tasks,
    events: data.events,
    prefs,
    now,
    preserved: (saved?.slots || []).filter(
      (s) => data.tasks.find((t) => t.id === s.task)?.status === 'completed',
    ),
    otherSlots: data.plans.filter((p) => p.id !== dayKey(now)).flatMap((p) => p.slots),
  })
  const metrics = [
    { name: 'Due today', n: counts.today, Icon: CalendarCheck, style: 'lilac' },
    { name: 'Completed', n: counts.completed, Icon: CheckCheck, style: 'mint' },
    { name: 'Pending', n: counts.pending, Icon: Clock3, style: 'sand' },
    { name: 'Overdue', n: counts.overdue, Icon: Flag, style: 'rose' },
  ]
  return (
    <>
      <Heading
        title={prefs.name ? 'Your overview, ' + prefs.name : 'Your overview'}
        subtitle={format(now, 'EEEE, d MMMM yyyy')}
        action={
          mode !== 'Sample' && (
            <Button variant="outline" onClick={switchSample}>
              Try sample data
            </Button>
          )
        }
      />
      <section className="capture">
        <div className="capture-art" aria-hidden="true">
          <i />
          <i />
          <i />
          <b />
        </div>
        <div className="capture-content">
          <div className="hero-label">
            <Sparkles size={15} /> Quick capture
          </div>
          <h2>What’s on your list?</h2>
          <QuickCapture open={open} />
        </div>
      </section>
      <div className="metrics">
        {metrics.map(({ name, n, Icon, style }) => (
          <div className="metric" key={name}>
            <div>
              <small>{name}</small>
              <strong>{n}</strong>
            </div>
            <span className={'icon-tile ' + style}>
              <Icon size={18} />
            </span>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <div className="section-title">
                <ListChecks size={19} />
                <h2>Priority queue</h2>
              </div>
              <Link to="/tasks" className="text-action">
                View tasks
              </Link>
            </div>
            {queue.length ? (
              queue.map((t) => <TaskRow key={t.id} task={t} open={open} />)
            ) : (
              <Empty title="Your priority queue is clear">
                Capture a task above to see what to work on first.
              </Empty>
            )}
            {queue[0] && (
              <p className="queue-reason">
                First up · {score(queue[0], now, prefs.thresholds).reason}
              </p>
            )}
          </section>
          <Analytics tasks={data.tasks} now={now} />
        </div>
        <div className="stack">
          <section className="panel">
            <div className="section-title">
              <Layers size={17} />
              <h2>Today’s workload</h2>
            </div>
            <div className="workload-number">
              {duration(plan.demand)} <small>/ {duration(plan.available)}</small>
            </div>
            <div className="meter">
              <i style={{ width: Math.min(100, plan.load.ratio * 100) + '%' }} />
            </div>
            <p className="sub">
              {plan.load.label} ·{' '}
              {plan.load.excess
                ? duration(plan.load.excess) + ' over capacity'
                : 'Open work versus remaining capacity'}
            </p>
            <Button asChild variant="outline">
              <Link to="/planner">Open Smart Planner</Link>
            </Button>
          </section>
          <section className="panel">
            <div className="section-title">
              <Flag size={17} />
              <h2>Upcoming deadlines</h2>
            </div>
            {upcoming.slice(0, 4).map((t) => (
              <button className="list-item item-button" onClick={() => open(t)} key={t.id}>
                <strong>{t.title}</strong>
                <small>{format(t.due!, 'EEE, d MMM · h:mm a')}</small>
              </button>
            ))}
            {!upcoming.length && <p className="sub">No deadlines in the next seven days.</p>}
          </section>
          <section className="panel">
            <div className="panel-head">
              <div className="section-title">
                <Folder size={17} />
                <h2>Active projects</h2>
              </div>
              <Link className="text-action" to="/projects">
                {projects.length} active · {finished} complete
              </Link>
            </div>
            {projects.slice(0, 4).map((p) => {
              const ts = data.tasks.filter((t) => t.project === p.id),
                n = ts.filter((t) => t.status === 'completed').length
              return (
                <div className="list-item" key={p.id}>
                  <strong>{p.title}</strong>
                  <div className="meter">
                    <i style={{ width: (ts.length ? (100 * n) / ts.length : 0) + '%' }} />
                  </div>
                  <small>
                    {n}/{ts.length} tasks complete
                  </small>
                </div>
              )
            })}
            {!personal.length && (
              <Link className="text-action pad" to="/projects">
                Create a project
              </Link>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
function Analytics({ tasks, now }: { tasks: Task[]; now: number }) {
  const [view, setView] = useState('Activity'),
    [period, setPeriod] = useState(7)
  const { prefs } = useSession()
  const days = Array.from({ length: period }, (_, i) => subDays(startOfDay(now), period - i - 1))
  const series = days.map((d) => ({
    day: format(d, period > 7 ? 'd MMM' : 'EEE'),
    Completed: tasks.filter((t) => t.completed !== null && isSameDay(t.completed, d)).length,
    Created: tasks.filter((t) => isSameDay(t.created, d)).length,
  }))
  const group = tasks.filter(
    (t) => t.due !== null && t.due >= +days[0] && t.due < +addDays(startOfDay(now), 1),
  )
  const done = group.filter((t) => t.status === 'completed').length
  const completed = tasks.filter(
    (t) => t.completed !== null && t.completed >= +days[0] && t.completed <= now,
  )
  const withDue = completed.filter((t) => t.due !== null),
    onTime = withDue.filter((t) => t.completed! <= t.due!).length
  const measured = completed.filter((t) => t.actual !== null)
  const bars = levels.map((level) => ({
    name: level,
    count: tasks.filter(
      (t) => t.status !== 'completed' && score(t, now, prefs.thresholds).level === level,
    ).length,
  }))
  return (
    <section className="panel analytics">
      <div className="panel-head">
        <div className="section-title">
          <Activity size={18} />
          <h2>Productivity</h2>
        </div>
        <select
          aria-label="Analytics period"
          value={period}
          onChange={(e) => setPeriod(Number(e.target.value))}
        >
          <option value={1}>Today</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </div>
      <p className="sub">
        {completed.length
          ? completed.length +
            ' ' +
            (completed.length === 1 ? 'task' : 'tasks') +
            ' finished ' +
            (period === 1 ? 'today' : 'in the last ' + period + ' days') +
            '. Keep it up!'
          : 'Complete a task to start tracking your progress.'}
      </p>
      <div className="segment compact">
        {['Activity', 'Completions', 'Priorities'].map((x) => (
          <button key={x} aria-pressed={view === x} onClick={() => setView(x)}>
            {x}
          </button>
        ))}
      </div>
      <div
        className="chart"
        role="img"
        aria-label={
          view === 'Priorities'
            ? bars.map((b) => b.name + ' ' + b.count).join(', ')
            : series.map((s) => s.day + ' ' + s.Completed + ' completed').join(', ')
        }
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          {view === 'Activity' ? (
            <LineChart data={series} margin={{ left: -23, right: 14, top: 12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} minTickGap={25} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
              <Tooltip />
              <Line
                dataKey="Created"
                stroke="#8a998a"
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                dataKey="Completed"
                stroke="#6864cb"
                strokeWidth={3}
                dot={period < 8}
                isAnimationActive={false}
              />
            </LineChart>
          ) : (
            <BarChart
              data={
                view === 'Priorities'
                  ? bars
                  : series.map((s) => ({ name: s.day, count: s.Completed }))
              }
              margin={{ left: -23, right: 14, top: 12, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" minTickGap={25} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#7772cf" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {view === 'Priorities' &&
                  bars.map((b, i) => (
                    <Cell key={b.name} fill={['#c66170', '#c48646', '#7875c1', '#6b9a88'][i]} />
                  ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      {view === 'Activity' && (
        <div className="chart-key">
          <span>● Completed</span>
          <span>┄ Created</span>
        </div>
      )}
      <div className="analytics-foot">
        <span>
          <b>{group.length ? Math.round((done / group.length) * 100) + '%' : '—'}</b>Tasks due
          completed
        </span>
        <span>
          <b>{withDue.length ? Math.round((100 * onTime) / withDue.length) + '%' : '—'}</b>Finished
          on time
        </span>
        <span>
          <b>
            {measured.length
              ? duration(measured.reduce((n, t) => n + t.minutes, 0)) +
                ' / ' +
                duration(measured.reduce((n, t) => n + t.actual!, 0))
              : '—'}
          </b>
          Estimated / actual
        </span>
      </div>
    </section>
  )
}
