import { formatTime, monthGrid, toDateString, weekDays } from '../utils/dates';

import { categoryClass } from '../utils/calendar';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// export const categoryClass = category => `cat-${(category || 'other').toLowerCase()}`;

function EventChip({ event }) {
  return (
    <span className={`lp-chip ${categoryClass(event.category)}`} title={`${formatTime(event.time)} ${event.title}`}>
      {formatTime(event.time)} {event.title}
    </span>
  );
}

export function MonthView({ cursor, selectedDate, eventsMap, today, onSelect }) {
  const month = cursor.getMonth();
  const grid = monthGrid(cursor.getFullYear(), month);
  // Drop the last week when it only contains days of the next month
  const days = grid[35].getMonth() === month ? grid : grid.slice(0, 35);

  return (
    <div className="lp-month" role="grid" aria-label="Month calendar">
      {WEEKDAYS.map(day => <div key={day} className="lp-weekday" role="columnheader">{day}</div>)}

      {days.map(day => {
        const key = toDateString(day);
        const events = eventsMap[key] || [];
        const classes = [
          'lp-day',
          day.getMonth() !== month && 'is-outside',
          key === today && 'is-today',
          key === selectedDate && 'is-selected',
        ].filter(Boolean).join(' ');

        return (
          <button key={key} type="button" className={classes} onClick={() => onSelect(key)}
                  aria-label={`${key}, ${events.length} event(s)`}>
            <span className="lp-day-number">{day.getDate()}</span>
            {events.slice(0, 2).map(event => <EventChip key={event.id} event={event} />)}
            {events.length > 2 && <span className="lp-more">+{events.length - 2} more</span>}
          </button>
        );
      })}
    </div>
  );
}

export function WeekView({ cursor, selectedDate, eventsMap, today, onSelect }) {
  return (
    <div className="lp-week" role="grid" aria-label="Week calendar">
      {weekDays(cursor).map(day => {
        const key = toDateString(day);
        const events = eventsMap[key] || [];
        const classes = ['lp-week-day', key === today && 'is-today', key === selectedDate && 'is-selected']
          .filter(Boolean).join(' ');

        return (
          <button key={key} type="button" className={classes} onClick={() => onSelect(key)}>
            <span className="lp-week-head">
              {day.toLocaleDateString('en-US', { weekday: 'short' })}
              <strong>{day.getDate()}</strong>
            </span>
            {events.length === 0 && <span className="lp-muted">Free</span>}
            {events.map(event => <EventChip key={event.id} event={event} />)}
          </button>
        );
      })}
    </div>
  );
}
