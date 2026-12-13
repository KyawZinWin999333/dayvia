import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns'

export const dateKey = (day: Date) => format(day, 'yyyy-MM-dd')
export const mondayOf = (day: Date) => startOfWeek(day, { weekStartsOn: 1 })
export const weekDays = (day: Date) =>
  Array.from({ length: 7 }, (_, i) => addDays(mondayOf(day), i))
export const monthDays = (day: Date) =>
  eachDayOfInterval({
    start: mondayOf(startOfMonth(day)),
    end: endOfWeek(endOfMonth(day), { weekStartsOn: 1 }),
  })
