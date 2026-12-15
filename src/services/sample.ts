import { addDays } from 'date-fns'
import { atTime, dayKey } from '@/domain/intelligence'
import { withImportance } from '@/domain/importance'
import { defaults, emptyData, newTask, type Data, type Task } from '@/domain/model'
import type { Repository } from './repository'

export function sampleData(now = Date.now()): Data {
  const data = emptyData()
  const date = (days: number, time: string) => atTime(dayKey(addDays(now, days)), time)
  const task = (id: string, title: string, fields: Partial<Task>) =>
    withImportance({ ...newTask(), id, title, created: date(-2, '10:00'), ...fields })
  data.preferences = [{ ...defaults, days: [0, 1, 2, 3, 4, 5, 6], cap: 200 }]
  data.projects = [
    {
      id: 'ml-project',
      title: 'Machine learning coursework',
      description: 'Train a baseline model and submit the report.',
      start: dayKey(addDays(now, -2)),
      due: date(5, '17:00'),
      archived: false,
      milestones: [{ id: 'draft', title: 'Report draft due', due: date(2, '16:00'), done: false }],
    },
  ]
  data.tasks = [
    task('assignment', 'Submit ML assignment', {
      category: 'Assignment',
      project: 'ml-project',
      minutes: 90,
      due: date(1, '13:00'),
      status: 'in_progress',
      subtasks: [
        { title: 'Train baseline model', done: true },
        { title: 'Write results section', done: false },
      ],
    }),
    task('exam', 'Prepare for database exam', {
      category: 'Examination',
      minutes: 60,
      due: date(8, '10:00'),
    }),
    task('receipt', 'Send lab attendance form', {
      category: 'Personal',
      minutes: 10,
      due: date(-1, '17:00'),
    }),
    task('reading', 'Optional reading on model tuning', { minutes: 25, due: null }),
    task('slides', 'Share presentation slides', {
      project: 'ml-project',
      minutes: 20,
      due: date(0, '23:59'),
    }),
    task('dataset', 'Clean the training dataset', {
      project: 'ml-project',
      minutes: 45,
      actual: 35,
      due: date(0, '12:00'),
      status: 'completed',
      completed: now,
    }),
  ]
  data.events = [
    { id: 'class', title: 'Database lecture', start: date(1, '10:00'), end: date(1, '11:00') },
  ]
  data.notes = [
    {
      id: 'experiment',
      title: 'Experiment notes',
      body: 'Compare baseline accuracy and record two examples of misclassified rows.',
      modified: now,
    },
  ]
  return data
}

export function createSampleWorkspace() {
  let data = sampleData()
  const listeners = new Set<(data: Data) => void>()
  const publish = () => listeners.forEach((receive) => receive(data))
  const repo: Repository = {
    watch(receive) {
      listeners.add(receive)
      receive(data)
      return () => {
        listeners.delete(receive)
      }
    },
    async put(kind, item) {
      data = { ...data, [kind]: [...data[kind].filter((row) => row.id !== item.id), item] }
      publish()
    },
    async remove(kind, id) {
      data = { ...data, [kind]: data[kind].filter((row) => row.id !== id) }
      publish()
    },
    async savePlan(plan, expected) {
      if ((data.plans.find((item) => item.id === plan.id)?.revision || '') !== expected)
        throw Error('The saved plan changed. Generate a fresh draft.')
      await repo.put('plans', plan)
    },
  }
  return { repo, blobs: new Map<string, Blob>() }
}
