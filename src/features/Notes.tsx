import { useState } from 'react'
import { Plus, Notebook } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { useSession } from '@/services/session'
import { id, newTask, type Note } from '@/domain/model'
import { quickParse } from '@/domain/intelligence'
import type { Workspace } from '@/hooks/useWorkspace'
import { FocusEditor } from '@/components/FocusEditor'
import { Empty, Heading, Modal, useSubmit } from '@/components/common'
import { Button } from '@/components/ui/button'
import type { OpenTask } from './Tasks'
export function Notes({ workspace, open }: { workspace: Workspace; open: OpenTask }) {
  const { data, repo, mode } = useSession(),
    [note, set] = useState<Note | null>(null),
    [legacy, editLegacy] = useState<string | null>(null),
    [remove, confirm] = useState(false)
  const { run, errorNode, busy } = useSubmit()
  return (
    <>
      <Heading
        title="Notes"
        subtitle="Keep ideas here and turn actionable notes into tasks."
        action={
          <Button
            onClick={() => {
              confirm(false)
              set({ id: id(), title: '', body: '', modified: Date.now() })
            }}
          >
            <Plus size={16} />
            New note
          </Button>
        }
      />
      <div className="project-grid">
        {data.notes
          .slice()
          .sort((a, b) => b.modified - a.modified)
          .map((n) => (
            <section className="panel" key={n.id}>
              <Notebook className="accent" size={19} />
              <h2>{n.title}</h2>
              <p className="note-body">{n.body}</p>
              <div className="panel-head">
                <small>{format(n.modified, 'd MMM yyyy')}</small>
                <button
                  className="text-action"
                  onClick={() => {
                    confirm(false)
                    set(n)
                  }}
                >
                  Edit note
                </button>
              </div>
            </section>
          ))}
      </div>
      {!data.notes.length && (
        <section className="panel">
          <Empty title="No notes yet">Capture an idea, meeting summary or project reference.</Empty>
        </section>
      )}
      {mode === 'Device' && Object.keys(workspace.entries).length > 0 && (
        <section className="panel pad-top">
          <h2>Milestone 1 focus journal</h2>
          <p className="sub">Review the original date and deadline before creating a task.</p>
          {Object.entries(workspace.entries)
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([key, text]) => (
              <div className="list-item" key={key}>
                <small>{format(parseISO(key), 'EEE, d MMM yyyy')}</small>
                <strong>{text}</strong>
                <div className="actions">
                  <button
                    className="text-action"
                    onClick={() => open({ ...newTask(), ...quickParse(text, parseISO(key)) })}
                  >
                    Turn into task
                  </button>
                  <button className="text-action" onClick={() => editLegacy(key)}>
                    Edit focus
                  </button>
                </div>
              </div>
            ))}
        </section>
      )}
      {legacy && (
        <FocusEditor
          day={parseISO(legacy)}
          current={workspace.entries[legacy]}
          onSave={(value) => workspace.saveFocus(parseISO(legacy), value)}
          onClose={() => editLegacy(null)}
        />
      )}
      {note && (
        <Modal
          title={data.notes.some((n) => n.id === note.id) ? 'Edit note' : 'New note'}
          close={() => set(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void run(async () => {
                if (!note.title.trim()) throw Error('Enter a title.')
                await repo.put('notes', { ...note, title: note.title.trim(), modified: Date.now() })
                set(null)
              })
            }}
          >
            <label>
              Title
              <input
                required
                maxLength={240}
                value={note.title}
                onChange={(e) => set({ ...note, title: e.target.value })}
              />
            </label>
            <label>
              Note
              <textarea
                rows={6}
                maxLength={20000}
                value={note.body}
                onChange={(e) => set({ ...note, body: e.target.value })}
              />
            </label>
            {errorNode}
            <div className="editor-actions">
              {data.notes.some((n) => n.id === note.id) && (
                <button type="button" className="text-action danger" onClick={() => confirm(true)}>
                  Delete note
                </button>
              )}
              <Button disabled={busy}>Save note</Button>
            </div>
            {remove && (
              <Button
                disabled={busy}
                type="button"
                onClick={() =>
                  void run(async () => {
                    await repo.remove('notes', note.id)
                    set(null)
                  })
                }
              >
                Confirm delete
              </Button>
            )}
          </form>
        </Modal>
      )}
    </>
  )
}
