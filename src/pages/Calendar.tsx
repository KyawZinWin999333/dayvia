import { format } from 'date-fns'
import { Pencil, Plus, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MonthCalendar } from '@/components/MonthCalendar'
import { dateKey } from '@/lib/calendar'
import type { DayProps } from './Overview'

export function Calendar(props: DayProps) {
  const focus = props.entries[dateKey(props.selected)]
  return (
    <>
      <div className="page-heading">
        <h1>Calendar</h1>
      </div>
      <div className="calendar-layout">
        <MonthCalendar {...props} />
        <section className="panel selected-day">
          <div className="section-title">
            <Sun size={18} />
            <h2>{format(props.selected, 'EEEE, d MMMM')}</h2>
          </div>
          <p>{focus || 'No daily focus set for this date.'}</p>
          <Button onClick={props.edit}>
            {focus ? <Pencil size={16} /> : <Plus size={16} />}{' '}
            {focus ? 'Edit daily focus' : 'Set daily focus'}
          </Button>
        </section>
      </div>
    </>
  )
}
