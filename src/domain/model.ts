export type Level = 'urgent' | 'high' | 'medium' | 'low'
export type Status = 'todo' | 'in_progress' | 'completed'
export type Task = {
  id: string
  title: string
  description: string
  category: string
  importanceMode?: 'auto' | 'manual'
  importance: number
  manual: Level | ''
  due: number | null
  minutes: number
  actual: number | null
  status: Status
  completed: number | null
  created: number
  project: string
  subtasks: { title: string; done: boolean }[]
}
export type Milestone = { id: string; title: string; due: number; done: boolean }
export type Project = {
  milestones?: Milestone[]
  id: string
  title: string
  description: string
  due: number | null
  start: string
  archived: boolean
}
export function projectFinished(project: Project, tasks: Task[]) {
  const assigned = tasks.filter((task) => task.project === project.id)
  const milestones = project.milestones ?? []
  return (
    assigned.length + milestones.length > 0 &&
    assigned.every((task) => task.status === 'completed') &&
    milestones.every((m) => m.done)
  )
}
export type Note = { id: string; title: string; body: string; modified: number }
export type FixedEvent = { id: string; title: string; start: number; end: number }
export type Slot = { task: string; title: string; start: number; end: number }
export type Plan = { id: string; slots: Slot[]; revision: string; savedAt: number }
export const defaultThresholds = { urgent: 85, high: 70, medium: 45 }
export type Preferences = {
  thresholds?: typeof defaultThresholds
  avatar?: string
  id: string
  name: string
  start: string
  end: string
  days: number[]
  cap: number
  pause: number
  session: number
  alerts: boolean
}
export type Attachment = {
  driveId?: string
  id: string
  name: string
  type: string
  size: number
  target: string
  kind: 'task' | 'project'
  created: number
}
export type Tables = {
  tasks: Task
  projects: Project
  notes: Note
  events: FixedEvent
  plans: Plan
  preferences: Preferences
  receipts: { id: string; readAt: number }
  files: Attachment
}
export type Collection = keyof Tables
export type Data = { [K in Collection]: Tables[K][] }
export const collections: Collection[] = [
  'tasks',
  'projects',
  'notes',
  'events',
  'plans',
  'preferences',
  'receipts',
  'files',
]
export const emptyData = (): Data => ({
  tasks: [],
  projects: [],
  notes: [],
  events: [],
  plans: [],
  preferences: [],
  receipts: [],
  files: [],
})
export const defaults: Preferences = {
  id: 'main',
  name: '',
  start: '09:00',
  end: '17:00',
  days: [1, 2, 3, 4, 5],
  cap: 360,
  pause: 10,
  session: 50,
  alerts: true,
}
export const categories = [
  'Assignment',
  'Test',
  'Examination',
  'Meeting',
  'Project',
  'Work',
  'Personal',
  'Other',
]
export const levels: Level[] = ['urgent', 'high', 'medium', 'low']
export const statusLabel: Record<Status, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  completed: 'Completed',
}
export const id = () => crypto.randomUUID()
export const newTask = (): Task => ({
  id: id(),
  title: '',
  description: '',
  category: 'Other',
  importanceMode: 'auto',
  importance: 50,
  manual: '',
  due: null,
  minutes: 45,
  actual: null,
  status: 'todo',
  completed: null,
  created: Date.now(),
  project: '',
  subtasks: [],
})
