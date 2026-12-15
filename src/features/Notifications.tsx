import { Invitations } from './Shared'
import { format } from 'date-fns'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Empty, Heading } from '@/components/common'
import { useSession } from '@/services/session'
import { projectFinished, type Data } from '@/domain/model'
export function alerts(data: Data, now: number) {
  const horizon = now + 7 * 86400000
  const list: { id: string; title: string; reason: string; time: number; route: string }[] = []
  for (const t of data.tasks)
    if (t.due !== null && t.due <= horizon && t.status !== 'completed') {
      const reason = t.due < now ? 'Overdue' : 'Upcoming deadline'
      list.push({
        id: t.id + '-' + t.due + '-' + reason,
        title: t.title,
        reason,
        time: t.due,
        route: '/tasks',
      })
    }
  for (const e of data.events)
    if (e.start >= now && e.start <= horizon)
      list.push({
        id: e.id + '-' + e.start,
        title: e.title,
        reason: 'Fixed event',
        time: e.start,
        route: '/calendar',
      })
  for (const p of data.projects)
    if (!p.archived && !projectFinished(p, data.tasks) && p.due && p.due <= horizon)
      list.push({
        id: p.id + '-' + p.due,
        title: p.title,
        reason: 'Project deadline',
        time: p.due,
        route: '/projects',
      })
  for (const p of data.projects.filter((p) => !p.archived))
    for (const m of p.milestones || [])
      if (!m.done && m.due <= horizon)
        list.push({
          id: m.id + '-' + m.due,
          title: p.title + ' · ' + m.title,
          reason: 'Project milestone',
          time: m.due,
          route: '/projects',
        })
  return list.sort((a, b) => a.time - b.time)
}
export function Notifications() {
  const { data, repo, now, prefs, report, invites, teamError, identity } = useSession(),
    rows = prefs.alerts ? alerts(data, now) : [],
    read = new Set(data.receipts.map((r) => r.id))
  return (
    <>
      <Heading
        title="Notifications"
        subtitle="Upcoming events and deadlines from your workspace."
      />
      {teamError && <p role="alert">{teamError}</p>}
      {identity && !identity.verified && (
        <p className="sub">
          Verify your email to receive project invitations.{' '}
          <Link className="text-action" to="/settings">
            Account settings
          </Link>
        </p>
      )}
      <Invitations />
      {(!invites.length || rows.length > 0) && (
        <section className="panel">
          {!rows.length && (
            <Empty title={prefs.alerts ? 'You’re all caught up' : 'In-app reminders are paused'}>
              {prefs.alerts ? (
                'New deadlines and events appear here within seven days.'
              ) : (
                <Link to="/settings">Manage notification preferences</Link>
              )}
            </Empty>
          )}
          {rows.map((r) => (
            <div className="notification" key={r.id}>
              <div>
                <small>
                  {r.reason} · {format(r.time, 'EEE, d MMM · h:mm a')}
                </small>
                <Link to={r.route} className="plain-title">
                  {r.title}
                </Link>
              </div>
              <Button
                variant="outline"
                onClick={() =>
                  void (
                    read.has(r.id)
                      ? repo.remove('receipts', r.id)
                      : repo.put('receipts', { id: r.id, readAt: Date.now() })
                  ).catch((e) => report(String(e)))
                }
              >
                {read.has(r.id) ? 'Mark unread' : 'Mark read'}
              </Button>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
