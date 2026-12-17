import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { Link } from 'react-router-dom'
import { Users } from 'lucide-react'
import { Modal, useSubmit } from '@/components/common'
import { Button } from '@/components/ui/button'
import { localInput } from '@/domain/intelligence'
import { statusLabel, type Attachment, type Status } from '@/domain/model'
import { useSession } from '@/services/session'
import type { Team, Invite, Work, Role } from '@/services/teams'
import { Files } from './Files'

const api = () => import('@/services/teams')
export function Invitations() {
  const { identity, invites, repo, data, now, report } = useSession()
  const { run, busy, errorNode } = useSubmit()
  if (!identity || !invites.length) return null
  return (
    <section className="panel team-invites">
      <h2>Project invitations</h2>
      {invites.map((i) => {
        const key = i.id + '-' + i.sent?.seconds
        const read = data.receipts.some((r) => r.id === key)
        const expired = i.sent && now >= i.sent.toMillis() + 7 * 86400000
        return (
          <div className="team-row" key={i.id}>
            <div>
              <strong>{i.title}</strong>
              <small>
                {i.role} ·{' '}
                {expired
                  ? 'Expired'
                  : i.sent
                    ? 'Invited ' + format(i.sent.toMillis(), 'd MMM, h:mm a')
                    : 'Pending'}
              </small>
            </div>
            <div className="actions">
              {!expired && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await (await api()).accept(i, identity.uid)
                      report('Joined ' + i.title + '. Open My Projects → Shared.')
                    })
                  }
                >
                  Accept
                </Button>
              )}
              <button
                disabled={busy}
                className="text-action"
                onClick={() =>
                  void run(async () => {
                    await (await api()).dismiss(i)
                  })
                }
              >
                {expired ? 'Dismiss' : 'Decline'}
              </button>
              <button
                disabled={busy}
                className="text-action"
                onClick={() =>
                  void run(() =>
                    read
                      ? repo.remove('receipts', key)
                      : repo.put('receipts', { id: key, readAt: Date.now() }),
                  )
                }
              >
                {read ? 'Mark unread' : 'Mark read'}
              </button>
            </div>
          </div>
        )
      })}
      {errorNode}
    </section>
  )
}
export function SharedProjects() {
  const { identity, teams, teamError } = useSession()
  const [selected, select] = useState('')
  const [creating, create] = useState(false)
  const team = teams.find((t) => t.id === selected)
  useEffect(() => {
    if (selected && !team) select('')
  }, [selected, team])
  if (!identity)
    return (
      <section className="panel">
        <h2>Work with a team</h2>
        <p className="sub">
          Shared projects require a Firebase account. Open the Firebase or emulator version and sign
          in to invite editors and viewers. Personal projects stay private.
        </p>
      </section>
    )
  return (
    <div className="stack">
      {teamError && <p role="alert">{teamError}</p>}
      <p className="sub">
        Project invitations appear here and in Notifications. Sharing a project does not grant
        access to its Google Drive files.
      </p>
      {!identity.verified && (
        <p className="panel">
          Verify your email to receive invitations.{' '}
          <Link className="text-action" to="/settings">
            Open account settings
          </Link>
        </p>
      )}
      <Invitations />
      <div className="panel-head">
        <h2>Shared projects</h2>
        <Button onClick={() => create(true)}>New shared project</Button>
      </div>
      {!teams.length && !teamError && (
        <p className="panel">
          Create a shared project to collaborate on tasks and files, or accept an invitation from a
          teammate.
        </p>
      )}
      <div className="project-grid">
        {teams.map((t) => (
          <section key={t.id} className="panel">
            <div className="panel-head">
              <span className="icon-tile">
                <Users size={19} />
              </span>
              <small>
                {t.owner === identity.uid ? 'Owner' : t.roles[identity.uid]} ·{' '}
                {Object.keys(t.roles).length}{' '}
                {Object.keys(t.roles).length === 1 ? 'member' : 'members'}
              </small>
            </div>
            <h2>{t.title}</h2>
            <p className="sub">{t.description}</p>
            {t.due !== null && <small>Due {format(t.due, 'd MMM yyyy, h:mm a')}</small>}
            <div className="pad">
              <Button variant="outline" onClick={() => select(t.id)}>
                Open project
              </Button>
            </div>
          </section>
        ))}
      </div>
      {creating && (
        <Modal title="New shared project" close={() => create(false)}>
          <TeamForm close={() => create(false)} />
        </Modal>
      )}
      {team && (
        <TeamBoard
          key={team.id + ':' + team.roles[identity.uid]}
          team={team}
          uid={identity.uid}
          close={() => select('')}
        />
      )}
    </div>
  )
}
function TeamForm({ team, close }: { team?: Team; close: () => void }) {
  const { identity } = useSession()
  const [title, setTitle] = useState(team?.title ?? '')
  const [description, describe] = useState(team?.description ?? '')
  const [due, setDue] = useState(localInput(team?.due ?? null))
  const { run, busy, errorNode } = useSubmit()
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void run(async () => {
          if (!identity || !title.trim()) throw Error('Enter a project title.')
          await (
            await api()
          ).saveTeam(
            identity,
            { title: title.trim(), description, due: due ? +new Date(due) : null },
            team,
          )
          close()
        })
      }}
    >
      <label>
        Project title
        <input required maxLength={240} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label>
        Description
        <textarea maxLength={5000} value={description} onChange={(e) => describe(e.target.value)} />
      </label>
      <label>
        Deadline
        <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
      </label>
      {errorNode}
      <Button disabled={busy}>Save shared project</Button>
    </form>
  )
}
function TeamBoard({ team, uid, close }: { team: Team; uid: string; close: () => void }) {
  const [work, tasks] = useState<Work[]>([])
  const [attachments, files] = useState<Attachment[]>([])
  const [pending, sent] = useState<Invite[]>([])
  const [issue, error] = useState('')
  const [title, name] = useState('')
  const [due, deadline] = useState('')
  const [edit, editing] = useState(false)
  const [confirm, ask] = useState('')
  const { run, busy, errorNode } = useSubmit()
  const writable = team.roles[uid] === 'editor'
  const done = work.filter((t) => t.status === 'completed').length
  const { id, owner } = team
  useEffect(() => {
    let active = true
    let stop = () => {}
    const fail = () => error('Unable to load this project. Reopen it to check your access.')
    api()
      .then((service) => {
        if (active) stop = service.followWork({ id, owner }, uid, tasks, files, sent, fail)
      })
      .catch(fail)
    return () => {
      active = false
      stop()
    }
  }, [id, owner, uid])
  return (
    <Modal title={team.title} close={close}>
      {issue ? (
        <p role="alert">{issue}</p>
      ) : (
        <div className="team-board">
          <div>
            <p className="sub">
              {uid === owner
                ? 'Owner · Manage members and edit tasks'
                : writable
                  ? 'Editor · You can edit project details and tasks'
                  : 'Viewer · Read only'}
            </p>
            <p>{team.description}</p>
            {team.due !== null && <small>Due {format(team.due, 'd MMM yyyy, h:mm a')}</small>}
            {writable && (
              <button className="text-action" onClick={() => editing(!edit)}>
                {edit ? 'Cancel edit' : 'Edit project'}
              </button>
            )}
            {edit && writable && <TeamForm team={team} close={() => editing(false)} />}
          </div>
          <section>
            <h3>Shared tasks</h3>
            <div className="meter">
              <i style={{ width: (work.length ? (done / work.length) * 100 : 0) + '%' }} />
            </div>
            <small>
              {done} of {work.length} tasks complete
            </small>
            {work.map((t) => (
              <div className="team-row" key={t.id}>
                <div>
                  <strong>{t.title}</strong>
                  {t.due !== null && <small>{format(t.due, 'EEE, d MMM · h:mm a')}</small>}
                </div>
                {writable ? (
                  <div className="actions">
                    <select
                      aria-label={'Status of ' + t.title}
                      value={t.status}
                      disabled={busy}
                      onChange={(e) => {
                        const status = e.target.value as Status
                        void run(async () => {
                          await (await api()).changeStatus(team, t, status)
                        })
                      }}
                    >
                      {Object.entries(statusLabel).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <button
                      className="text-action"
                      disabled={busy}
                      onClick={() =>
                        confirm === t.id
                          ? void run(async () => {
                              await (await api()).removeWork(team, t)
                              ask('')
                            })
                          : ask(t.id)
                      }
                    >
                      {confirm === t.id ? 'Confirm delete' : 'Delete'}
                    </button>
                  </div>
                ) : (
                  <small>{statusLabel[t.status]}</small>
                )}
              </div>
            ))}
            {writable && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void run(async () => {
                    if (!title.trim()) throw Error('Enter a shared task title.')
                    await (await api()).addWork(team, title.trim(), due ? +new Date(due) : null)
                    name('')
                    deadline('')
                  })
                }}
              >
                <div className="form-grid">
                  <label>
                    Task title
                    <input
                      required
                      maxLength={240}
                      value={title}
                      onChange={(e) => name(e.target.value)}
                    />
                  </label>
                  <label>
                    Deadline
                    <input
                      type="datetime-local"
                      value={due}
                      onChange={(e) => deadline(e.target.value)}
                    />
                  </label>
                </div>
                <Button disabled={busy}>Add shared task</Button>
              </form>
            )}
            {errorNode}
          </section>
          <Files target={id} kind="project" shared={attachments} readOnly={!writable} />
          <Members team={team} pending={pending} owner={owner === uid} />
        </div>
      )}
    </Modal>
  )
}
function Members({ team, pending, owner }: { team: Team; pending: Invite[]; owner: boolean }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('viewer')
  const [confirm, ask] = useState('')
  const { run, busy, errorNode } = useSubmit()
  const { report } = useSession()
  return (
    <section>
      <h3>Members</h3>
      {Object.entries(team.emails).map(([uid, address]) => (
        <div key={uid} className="team-row">
          <span>{address}</span>
          {uid === team.owner ? (
            <small>Owner</small>
          ) : owner ? (
            <div className="actions">
              <select
                aria-label={'Role for ' + address}
                value={team.roles[uid]}
                disabled={busy}
                onChange={(e) => {
                  const next = e.target.value as Role
                  void run(async () => {
                    await (await api()).changeMember(team, uid, next)
                  })
                }}
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                className="text-action"
                disabled={busy}
                onClick={() =>
                  confirm === uid
                    ? void run(async () => {
                        await (await api()).changeMember(team, uid, null)
                        ask('')
                      })
                    : ask(uid)
                }
              >
                {confirm === uid ? 'Confirm removal' : 'Remove'}
              </button>
            </div>
          ) : (
            <small>{team.roles[uid]}</small>
          )}
        </div>
      ))}
      {owner && (
        <>
          {pending.map((i) => (
            <div key={i.id} className="team-row">
              <span>
                {i.email}
                <small>
                  {i.role} ·{' '}
                  {i.sent && i.sent.toMillis() + 7 * 86400000 <= Date.now() ? 'Expired' : 'Pending'}
                </small>
              </span>
              <button
                className="text-action"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await (await api()).dismiss(i)
                  })
                }
              >
                Revoke invite
              </button>
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void run(async () => {
                await (await api()).invite(team, email, role)
                setEmail('')
                report('Invitation sent in Dayvia.')
              })
            }}
          >
            <div className="form-grid">
              <label>
                Teammate’s email
                <input
                  required
                  type="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Role
                <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </select>
              </label>
            </div>
            <small>
              Invites appear in Dayvia for seven days. Members can see each other’s email addresses.
              Editors can change tasks, project details and files.
            </small>
            <Button disabled={busy}>Send invitation</Button>
          </form>
        </>
      )}
      {errorNode}
    </section>
  )
}
