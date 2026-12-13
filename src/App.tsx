import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { startOfMonth } from 'date-fns'
import { Shell } from '@/components/layout/Shell'
import { FocusEditor } from '@/components/FocusEditor'
import { useWorkspace } from '@/hooks/useWorkspace'
import { dateKey } from '@/lib/calendar'
import { Calendar } from '@/pages/Calendar'
import { Overview } from '@/pages/Overview'
import { Settings } from '@/pages/Settings'

export function App() {
  const workspace = useWorkspace()
  const [selected, setSelected] = useState(() => new Date())
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [editing, setEditing] = useState(false)
  function onSelect(day: Date) {
    setSelected(day)
    setMonth(startOfMonth(day))
  }
  const props = {
    selected,
    month,
    onSelect,
    entries: workspace.entries,
    onMonth: setMonth,
    edit: () => setEditing(true),
  }
  return (
    <Shell workspace={workspace}>
      <Routes>
        <Route index element={<Overview {...props} />} />
        <Route path="/calendar" element={<Calendar {...props} />} />
        <Route path="/settings" element={<Settings workspace={workspace} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {editing && (
        <FocusEditor
          day={selected}
          current={workspace.entries[dateKey(selected)] || ''}
          onSave={(value) => workspace.saveFocus(selected, value)}
          onClose={() => setEditing(false)}
        />
      )}
    </Shell>
  )
}
