import { addWeeks, format, isSameDay, isToday } from 'date-fns'
import { CalendarDays, ChevronLeft, ChevronRight, Feather, Pencil, Plus, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FocusJournal } from '@/components/FocusJournal'
import { MonthCalendar } from '@/components/MonthCalendar'
import { dateKey, weekDays } from '@/lib/calendar'

export type DayProps = {
  selected: Date
  month: Date
  entries: Record<string, string>
  onSelect: (day: Date) => void
  onMonth: (day: Date) => void
  edit: () => void
}
export function Overview(props: DayProps) {
  const { selected, entries, onSelect, edit } = props
  const focus = entries[dateKey(selected)]
  const days = weekDays(selected)
  return (
    <>
      <div className="page-heading">
        <h1>Overview</h1>
        <span className="datestamp">
          <CalendarDays size={16} />
          {format(new Date(), 'EEEE, d MMMM yyyy')}
        </span>
      </div>
      <section className="focus-banner" aria-label="Selected daily focus">
        <div className="landscape" aria-hidden="true">
          <i className="orbit orbit-a" />
          <i className="orbit orbit-b" />
          <i className="sun-disc" />
          <i className="ridge ridge-far" />
          <i className="ridge ridge-mid" />
          <i className="ridge ridge-near" />
        </div>
        <div className="banner-content">
          <span className="hero-label">
            <Sun size={16} />
            {isToday(selected) ? 'Today’s focus' : 'Daily focus · ' + format(selected, 'd MMM')}
          </span>
          {focus ? (
            <h2 className="saved-focus">{focus}</h2>
          ) : (
            <h2>
              Your day,
              <br />
              <em>your direction.</em>
            </h2>
          )}
          <Button className="banner-button" variant="outline" onClick={edit}>
            {focus ? <Pencil size={15} /> : <Plus size={16} />}{' '}
            {focus ? 'Edit daily focus' : 'Set daily focus'}
          </Button>
        </div>
      </section>
      <div className="overview-grid">
        <div className="stack">
          <section className="panel week-panel">
            <div className="panel-head">
              <div className="section-title">
                <Feather size={18} />
                <h2>Week at a glance</h2>
              </div>
              <div className="controls">
                <Button
                  variant="icon"
                  aria-label="Previous week"
                  onClick={() => onSelect(addWeeks(selected, -1))}
                >
                  <ChevronLeft size={17} />
                </Button>
                <Button
                  variant="icon"
                  aria-label="Next week"
                  onClick={() => onSelect(addWeeks(selected, 1))}
                >
                  <ChevronRight size={17} />
                </Button>
              </div>
            </div>
            <p className="week-range">
              {format(days[0], 'd MMM')} – {format(days[6], 'd MMM yyyy')}
            </p>
            <div className="week-grid">
              {days.map((day) => (
                <button
                  key={dateKey(day)}
                  aria-label={'Select ' + format(day, 'EEEE, MMMM d')}
                  aria-pressed={isSameDay(day, selected)}
                  className={'week-day ' + (entries[dateKey(day)] ? 'has-entry' : '')}
                  onClick={() => onSelect(day)}
                >
                  <span>{format(day, 'EEE')}</span>
                  <strong>{format(day, 'd')}</strong>
                </button>
              ))}
            </div>
          </section>
          <FocusJournal entries={entries} days={days} onSelect={onSelect} />
        </div>
        <MonthCalendar {...props} />
      </div>
    </>
  )
}
