import type { Task } from './model'

type Signals = Pick<Task, 'title' | 'description' | 'category' | 'project'>
export function suggestImportance(task: Signals) {
  const text = (task.title + ' ' + task.description)
    .toLowerCase()
    .replace(/\b(?:not|never) optional\b/g, 'required')
    .replace(/\bnot (?:an? )?nice[- ]to[- ]have\b/g, 'required')
  if (/\b(optional|nice[- ]to[- ]have|low impact|not important|if (?:i have )?time)\b/.test(text))
    return { value: 25, reason: 'You described this work as optional.' }
  if (
    /\b(blocks? (?:the |my |our )?(?:team|release|launch)|blocking (?:the |my |our )?(?:team|release|launch)|client deliverable|critical milestone)\b/.test(
      text,
    )
  )
    return {
      value: 95,
      reason: 'The wording identifies a deliverable or dependency that affects others.',
    }
  if (
    task.category === 'Examination' ||
    /\b(exams?|examination|midterm|final assessment)\b/.test(text)
  )
    return { value: 90, reason: 'Exams and final assessments usually have a high academic impact.' }
  if (
    ['Assignment', 'Test'].includes(task.category) ||
    /\b(assignments?|graded|quiz|coursework)\b/.test(text)
  )
    return { value: 80, reason: 'This is assessed coursework.' }
  if (/\b(important|high impact|essential|must[- ]do)\b/.test(text))
    return { value: 80, reason: 'Your wording marks this task as important.' }
  if (task.project || task.category === 'Project')
    return { value: 65, reason: 'This task contributes to a project.' }
  return { value: 50, reason: 'A neutral starting point until you specify the impact.' }
}
export const importanceBand = (n: number) => (n >= 75 ? 'High' : n >= 40 ? 'Medium' : 'Low')
export function withImportance(task: Task): Task {
  return task.importanceMode === 'auto'
    ? { ...task, importance: suggestImportance(task).value }
    : task
}
