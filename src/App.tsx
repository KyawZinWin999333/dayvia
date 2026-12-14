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
import { SessionProvider } from '@/services/session'
import { newTask, type Task } from '@/domain/model'
export function App() {
  return (
    <SessionProvider login={<Auth />}>
      <Workspace />
    </SessionProvider>
  )
}
function Workspace() {
  const workspace = useWorkspace(),
    [task, edit] = useState<Task | null>(null)
  const open = (next?: Task) => edit(next || newTask())
  return (
    <Shell workspace={workspace} add={() => open()}>
      <Routes>
        <Route index element={<Overview open={open} />} />
        <Route path="/tasks" element={<Tasks open={open} />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/calendar" element={<Calendar open={open} />} />
        <Route path="/projects" element={<Projects open={open} />} />
        <Route path="/notes" element={<Notes workspace={workspace} open={open} />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings workspace={workspace} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {task && <TaskEditor key={task.id} initial={task} close={() => edit(null)} />}
    </Shell>
  )
}
