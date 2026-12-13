import { format, parseISO } from 'date-fns'
import { BookOpen, NotebookPen } from 'lucide-react'
import { dateKey } from '@/lib/calendar'

export function FocusJournal({
  entries,
  days,
  onSelect,
}: {
  entries: Record<string, string>
  days: Date[]
  onSelect: (date: Date) => void
}) {
  const keys = days.map(dateKey).filter((key) => entries[key])
  return (
    <section className="panel journal">
      <div className="section-title">
        <BookOpen size={18} />
        <h2>Focus journal</h2>
      </div>
      {keys.length === 0 ? (
        <div className="empty">
          <span className="empty-icon">
            <NotebookPen size={25} strokeWidth={1.5} />
          </span>
          <div>
            <h3>No focus entries this week</h3>
            <p>Set a daily focus to start your journal.</p>
          </div>
        </div>
      ) : (
        <ul>
          {keys.map((key) => (
            <li key={key}>
              <button onClick={() => onSelect(parseISO(key))}>
                <strong>{format(parseISO(key), 'EEE, d MMM')}</strong>
                <span>{entries[key]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
