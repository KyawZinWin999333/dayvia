import { SharedProjects } from './Shared'
import { useState } from 'react'
import { format } from 'date-fns'
import { Folder, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Empty, Heading, Modal, useSubmit } from '@/components/common'
import { useSession } from '@/services/session'
import { id, newTask, projectFinished, type Project } from '@/domain/model'
import { dayKey, localInput } from '@/domain/intelligence'
import { Files } from './Files'
import { TaskRow, type OpenTask } from './Tasks'
export function Projects({ open }: { open: OpenTask }) {
  const { data } = useSession(),
    [edit, set] = useState<Project | null>(null),
    [view, filter] = useState('Active')
  const archived = view === 'Archived'
  const projects = data.projects.filter((p) =>
    archived
      ? p.archived
      : !p.archived && projectFinished(p, data.tasks) === (view === 'Completed'),
  )
  return (
    <>
      <Heading
        title="My Projects"
        subtitle="Organise personal work or collaborate with a team."
        action={
          view !== 'Shared' && (
            <Button
              onClick={() =>
                set({
                  id: id(),
                  title: '',
                  description: '',
                  start: dayKey(new Date()),
                  due: null,
                  archived: false,
                })
              }
            >
              <Plus size={16} />
              New project
            </Button>
          )
        }
      />
      <div className="segment project-tabs">
        {['Active', 'Completed', 'Archived', 'Shared'].map((v) => (
          <button aria-pressed={view === v} key={v} onClick={() => filter(v)}>
            {v}
          </button>
        ))}
      </div>
      {view === 'Shared' ? (
        <SharedProjects />
      ) : (
        <>
          <div className="project-grid">
            {projects.map((p) => {
              const tasks = data.tasks.filter((t) => t.project === p.id),
                done = tasks.filter((t) => t.status === 'completed').length
              return (
                <section className="panel" key={p.id}>
                  <div className="panel-head">
                    <span className="icon-tile">
                      <Folder size={19} />
                    </span>
                    <button className="text-action" onClick={() => set(p)}>
                      Manage
                    </button>
                  </div>
                  <h2>{p.title}</h2>
                  <p className="sub">{p.description}</p>
                  <small>
                    {p.due ? 'Due ' + format(p.due, 'd MMM yyyy') : 'Open-ended project'}
                  </small>
                  <div className="meter">
                    <i style={{ width: (tasks.length ? (100 * done) / tasks.length : 0) + '%' }} />
                  </div>
                  <small>
                    {done} of {tasks.length} tasks complete
                    {!!p.milestones?.length &&
                      ' · ' +
                        p.milestones.filter((m) => m.done).length +
                        '/' +
                        p.milestones.length +
                        ' milestones'}
                  </small>
                  <div className="pad">
                    {tasks.map((t) => (
                      <TaskRow key={t.id} task={t} open={open} />
                    ))}
                  </div>
                  {!p.archived && (
                    <button
                      className="text-action"
                      onClick={() => open({ ...newTask(), project: p.id })}
                    >
                      Add project task
                    </button>
                  )}
                </section>
              )
            })}
          </div>
          {!projects.length && (
            <section className="panel">
              <Empty
                title={
                  archived
                    ? 'No archived projects'
                    : view === 'Completed'
                      ? 'No completed projects'
                      : 'Create your first project'
                }
              >
                {view === 'Completed'
                  ? 'Finish all the tasks and milestones in a project to see it here.'
                  : 'Each project has its own task list, progress and attachments.'}
              </Empty>
            </section>
          )}
        </>
      )}
      {edit && <ProjectEditor initial={edit} close={() => set(null)} />}
    </>
  )
}
function ProjectEditor({ initial, close }: { initial: Project; close: () => void }) {
  const [milestoneTitle, nameMilestone] = useState(''),
    [milestoneDate, dateMilestone] = useState('')
  const { data, repo } = useSession(),
    [p, set] = useState(initial),
    { run, busy, errorNode } = useSubmit(),
    exists = data.projects.some((x) => x.id === p.id)
  return (
    <Modal title={exists ? 'Manage project' : 'New project'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run(async () => {
            if (!p.title.trim()) throw Error('Enter a project title.')
            if (p.due && p.start > dayKey(p.due)) throw Error('Deadline precedes the start date.')
            await repo.put('projects', { ...p, title: p.title.trim() })
            close()
          })
        }}
      >
        <label>
          Project title
          <input
            required
            maxLength={240}
            value={p.title}
            onChange={(e) => set({ ...p, title: e.target.value })}
          />
        </label>
        <label>
          Description
          <textarea
            value={p.description}
            maxLength={5000}
            onChange={(e) => set({ ...p, description: e.target.value })}
          />
        </label>
        <div className="form-grid">
          <label>
            Start date
            <input
              type="date"
              required
              value={p.start}
              onChange={(e) => set({ ...p, start: e.target.value })}
            />
          </label>
          <label>
            Deadline
            <input
              type="datetime-local"
              value={localInput(p.due)}
              onChange={(e) =>
                set({ ...p, due: e.target.value ? +new Date(e.target.value) : null })
              }
            />
          </label>
        </div>
        <fieldset>
          <legend>Project milestones</legend>
          {(p.milestones || []).map((m) => (
            <div className="attachment" key={m.id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={m.done}
                  onChange={() =>
                    set({
                      ...p,
                      milestones: p.milestones?.map((x) =>
                        x.id === m.id ? { ...x, done: !x.done } : x,
                      ),
                    })
                  }
                />
                {m.title} · {format(m.due, 'd MMM')}
              </label>
              <button
                type="button"
                aria-label={'Remove ' + m.title}
                onClick={() =>
                  set({ ...p, milestones: p.milestones?.filter((x) => x.id !== m.id) })
                }
              >
                ×
              </button>
            </div>
          ))}
          <div className="form-grid">
            <input
              aria-label="Milestone title"
              maxLength={160}
              placeholder="Milestone title"
              value={milestoneTitle}
              onChange={(e) => nameMilestone(e.target.value)}
            />
            <input
              type="date"
              aria-label="Milestone date"
              value={milestoneDate}
              onChange={(e) => dateMilestone(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="text-action"
            disabled={!milestoneTitle.trim() || !milestoneDate}
            onClick={() => {
              set({
                ...p,
                milestones: [
                  ...(p.milestones || []),
                  {
                    id: id(),
                    title: milestoneTitle.trim(),
                    due: +new Date(milestoneDate + 'T17:00'),
                    done: false,
                  },
                ],
              })
              nameMilestone('')
              dateMilestone('')
            }}
          >
            Add milestone
          </button>
        </fieldset>
        {exists && (
          <label className="check">
            <input
              type="checkbox"
              checked={p.archived}
              onChange={(e) => set({ ...p, archived: e.target.checked })}
            />
            Archive project
          </label>
        )}
        {errorNode}
        <Button disabled={busy}>Save project</Button>
      </form>
      {exists && <Files target={p.id} kind="project" />}
    </Modal>
  )
}
