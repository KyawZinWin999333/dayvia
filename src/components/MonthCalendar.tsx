import { addMonths, format, isSameDay, isSameMonth, isToday, startOfMonth } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { dateKey, monthDays } from '@/lib/calendar'

type Props = {
  month: Date
  selected: Date
  entries: Record<string, string>
  onMonth: (date: Date) => void
  onSelect: (date: Date) => void
}
const labels = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
export function MonthCalendar({ month, selected, entries, onMonth, onSelect }: Props) {
  return (
    <section className="panel month-panel" aria-label="Monthly calendar">
      <div className="panel-head">
        <h2 aria-live="polite">{format(month, 'MMMM yyyy')}</h2>
        <div className="controls">
          <Button
            variant="icon"
            aria-label="Previous month"
            onClick={() => onMonth(addMonths(startOfMonth(month), -1))}
          >
            <ChevronLeft size={17} />
          </Button>
          <Button
            variant="icon"
            aria-label="Next month"
            onClick={() => onMonth(addMonths(startOfMonth(month), 1))}
          >
            <ChevronRight size={17} />
          </Button>
        </div>
      </div>
      <div className="month-grid">
        {labels.map((label) => (
          <span className="weekday" key={label}>
            {label}
          </span>
        ))}
        {monthDays(month).map((day) => (
          <button
            type="button"
            key={dateKey(day)}
            aria-label={
              format(day, 'EEEE, MMMM d, yyyy') + (entries[dateKey(day)] ? ', has a focus' : '')
            }
            aria-current={isToday(day) ? 'date' : undefined}
            aria-pressed={isSameDay(day, selected)}
            className={
              'month-day ' +
              (!isSameMonth(day, month) ? 'outside ' : '') +
              (entries[dateKey(day)] ? 'has-entry' : '')
            }
            onClick={() => onSelect(day)}
          >
            {format(day, 'd')}
          </button>
        ))}
      </div>
      <div className="calendar-foot">
        <span>
          <i /> Daily focus
        </span>
        <button className="text-action" onClick={() => onSelect(new Date())}>
          Go to today
        </button>
      </div>
    </section>
  )
}
