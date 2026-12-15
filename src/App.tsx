import { DriveProvider } from '@/features/vault/Connection'
import { Vault } from '@/features/vault/Vault'
import { DesktopReminders } from '@/features/DesktopReminders'
import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from '@/components/layout/Shell'
import { useWorkspace } from '@/hooks/useWorkspace'
import { Calendar } from '@/pages/Calendar'
import { Overview } from '@/pages/Overview'
import { Settings } from '@/pages/Settings'
import { Tasks, TaskEditor } from '@/features/Tasks'
import { Projects } from '@/features/Projects'
import { Notes } from '@/features/Notes'
import { Planner } from '@/features/Planner'
import { Notifications } from '@/features/Notifications'
import { Auth } from '@/features/Auth'
import { QuickCapture } from '@/features/QuickCapture'
import { Modal } from '@/components/common'
import { SessionProvider, useSession } from '@/services/session'
import { newTask, type Task } from '@/domain/model'
export function App() {
  return (
    <SessionProvider login={<Auth />}>
      <DriveProvider>
        <Workspace />
      </DriveProvider>
    </SessionProvider>
  )
}
function Workspace() {
  const [quick, setQuick] = useState(false)
  const workspace = useWorkspace(useSession().mode === 'Sample'),
    [task, edit] = useState<Task | null>(null)
  const open = (next?: Task) => {
    setQuick(false)
    edit(next || newTask())
  }
  return (
    <Shell workspace={workspace} add={() => setQuick(true)}>
      <DesktopReminders />
      <Routes>
        <Route index element={<Overview open={open} />} />
        <Route path="/tasks" element={<Tasks open={open} />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/calendar" element={<Calendar open={open} />} />
        <Route path="/projects" element={<Projects open={open} />} />
        <Route path="/vault" element={<Vault />} />
        <Route path="/notes" element={<Notes workspace={workspace} open={open} />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings workspace={workspace} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {quick && (
        <Modal title="Add a task" close={() => setQuick(false)}>
          <div className="quick-dialog">
            <QuickCapture open={open} />
            <button className="text-action" onClick={() => open()}>
              Enter details manually
            </button>
          </div>
        </Modal>
      )}
      {task && <TaskEditor key={task.id} initial={task} close={() => edit(null)} />}
    </Shell>
  )
}
