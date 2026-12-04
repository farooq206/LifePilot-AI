import { useEffect, useMemo, useState } from 'react';
import AiResult from '../components/AiResult';
import { MonthView, WeekView } from '../components/CalendarViews';
import { categoryClass } from '../utils/calendar';
import PageHeader from '../components/PageHeader';
import { useAiAction } from '../hooks/useAiAction';
import { logActivity } from '../utils/activityLogger';
import { eventsByDate, upcomingEvents } from '../utils/analytics';
import {
  addDays, describeMinutes, eventStamp, formatDay, formatTime,
  minutesUntil, nowStamp, toDateString, weekDays,
} from '../utils/dates';
import { readList, STORAGE_KEYS, writeList } from '../utils/storage';
import { getWorkspaceSnapshot } from '../utils/workspaceSnapshot';

const CATEGORIES = ['Meeting', 'Personal', 'Deadline', 'Study', 'Other'];

const emptyForm = date => ({ title: '', date, time: '09:00', description: '', category: 'Meeting' });

function EventRow({ event, onEdit, onDelete }) {
  return (
    <li className="lp-item">
      <div className="lp-time">{formatTime(event.time)}</div>
      <div className="lp-item-main">
        <strong>{event.title}</strong>
        <div className="lp-meta">
          <span className={`lp-badge ${categoryClass(event.category)}`}>{event.category || 'Other'}</span>
          {event.description && <span className="lp-muted">{event.description}</span>}
        </div>
      </div>
      <div className="lp-actions">
        <button className="lp-btn lp-btn-small" onClick={() => onEdit(event)}>Edit</button>
        <button className="lp-btn lp-btn-small lp-btn-danger" onClick={() => onDelete(event)}>Delete</button>
      </div>
    </li>
  );
}

function Calendar() {
  const todayDate = new Date();
  const today = toDateString(todayDate);

  const [events, setEvents] = useState(() => readList(STORAGE_KEYS.events));
  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(todayDate);
  const [selectedDate, setSelectedDate] = useState(today);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [form, setForm] = useState(() => emptyForm(today));
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState('');
  const schedule = useAiAction('/ai/schedule-day', 'schedule');

  useEffect(() => {
    writeList(STORAGE_KEYS.events, events);
  }, [events]);

  const filtered = useMemo(
    () => events.filter(event => categoryFilter === 'All' || (event.category || 'Other') === categoryFilter),
    [events, categoryFilter]
  );
  const eventsMap = useMemo(() => eventsByDate(filtered), [filtered]);

  const nextEvent = useMemo(() => upcomingEvents(events, new Date(), 365)[0], [events]);
  const selectedEvents = eventsMap[selectedDate] || [];

  const upcomingList = useMemo(
    () => filtered.filter(event => eventStamp(event) >= nowStamp())
      .sort((a, b) => eventStamp(a).localeCompare(eventStamp(b))),
    [filtered]
  );
  const pastList = useMemo(
    () => filtered.filter(event => eventStamp(event) < nowStamp())
      .sort((a, b) => eventStamp(b).localeCompare(eventStamp(a))),
    [filtered]
  );

  function selectDate(date) {
    setSelectedDate(date);
    schedule.reset();
    if (!editingId) setForm(current => ({ ...current, date }));
  }

  function move(direction) {
    setCursor(current => {
      if (view === 'week') return addDays(current, 7 * direction);
      return new Date(current.getFullYear(), current.getMonth() + direction, 1);
    });
  }

  function goToday() {
    setCursor(new Date());
    selectDate(today);
  }

  function saveEvent(event) {
    event.preventDefault();
    const title = form.title.trim();

    if (!title || !form.date || !form.time) {
      setFormError('Please enter a title, date and time.');
      return;
    }
    setFormError('');

    const details = `${title} - ${form.date} at ${form.time}`;

    if (editingId) {
      setEvents(current => current.map(item => item.id === editingId ? { ...item, ...form, title } : item));
      logActivity('Event updated', 'Calendar', details);
    } else {
      setEvents(current => [...current, { id: Date.now(), ...form, title }]);
      logActivity('Event created', 'Calendar', details);
    }

    setSelectedDate(form.date);
    setEditingId(null);
    setForm(emptyForm(form.date));
  }

  function editEvent(item) {
    setEditingId(item.id);
    setForm({
      title: item.title, date: item.date, time: item.time,
      description: item.description || '', category: item.category || 'Other',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm(selectedDate));
    setFormError('');
  }

  function deleteEvent(item) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;

    setEvents(current => current.filter(entry => entry.id !== item.id));
    logActivity('Event deleted', 'Calendar', item.title);
    if (editingId === item.id) cancelEdit();
  }

  const rangeTitle = view === 'week'
    ? (() => {
        const days = weekDays(cursor);
        return `${formatDay(toDateString(days[0]), { day: 'numeric', month: 'short' })} – ${formatDay(toDateString(days[6]), { day: 'numeric', month: 'short', year: 'numeric' })}`;
      })()
    : cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const nextMinutes = nextEvent ? minutesUntil(nextEvent) : null;

  return (
    <main className="main-content">
      <PageHeader
        section="Calendar"
        title="Calendar"
        heading="Your schedule"
        subtitle="Plan your days with month, week and list views."
      />

      {nextEvent && (
        <section className="lp-next">
          <span>⏰ Next up</span>
          <strong>{nextEvent.title}</strong>
          <span>
            {formatDay(nextEvent.date)} at {formatTime(nextEvent.time)}
            {nextMinutes !== null && ` · ${describeMinutes(nextMinutes)}`}
          </span>
        </section>
      )}

      <section className="panel">
        <h3>{editingId ? 'Edit event' : 'Add an event'}</h3>
        <form className="lp-form-row" onSubmit={saveEvent}>
          <input className="lp-input lp-grow" placeholder="Event title" value={form.title} maxLength={120}
                 aria-label="Event title" onChange={e => setForm({ ...form, title: e.target.value })} />
          <input className="lp-input" type="date" value={form.date} aria-label="Event date"
                 onChange={e => setForm({ ...form, date: e.target.value })} />
          <input className="lp-input" type="time" value={form.time} aria-label="Event time"
                 onChange={e => setForm({ ...form, time: e.target.value })} />
          <select className="lp-select" value={form.category} aria-label="Category"
                  onChange={e => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map(category => <option key={category}>{category}</option>)}
          </select>
          <input className="lp-input lp-grow" placeholder="Description (optional)" value={form.description}
                 maxLength={200} aria-label="Description"
                 onChange={e => setForm({ ...form, description: e.target.value })} />
          <button className="lp-btn lp-btn-primary" type="submit">{editingId ? 'Save changes' : 'Add event'}</button>
          {editingId && <button className="lp-btn" type="button" onClick={cancelEdit}>Cancel</button>}
        </form>
        {formError && <p className="lp-error">{formError}</p>}
      </section>

      <section className="panel">
        <div className="lp-toolbar">
          <div className="lp-segment" role="tablist" aria-label="Calendar view">
            {['month', 'week', 'list'].map(name => (
              <button key={name} role="tab" aria-selected={view === name}
                      className={view === name ? 'is-active' : ''} onClick={() => setView(name)}>
                {name[0].toUpperCase() + name.slice(1)}
              </button>
            ))}
          </div>

          {view !== 'list' && (
            <div className="lp-nav">
              <button className="lp-btn lp-btn-small" onClick={() => move(-1)} aria-label="Previous">‹</button>
              <strong className="lp-range">{rangeTitle}</strong>
              <button className="lp-btn lp-btn-small" onClick={() => move(1)} aria-label="Next">›</button>
              <button className="lp-btn lp-btn-small" onClick={goToday}>Today</button>
            </div>
          )}

          <select className="lp-select" value={categoryFilter} aria-label="Filter by category"
                  onChange={e => setCategoryFilter(e.target.value)}>
            <option>All</option>
            {CATEGORIES.map(category => <option key={category}>{category}</option>)}
          </select>
        </div>

        {view === 'month' && (
          <MonthView cursor={cursor} selectedDate={selectedDate} eventsMap={eventsMap} today={today} onSelect={selectDate} />
        )}
        {view === 'week' && (
          <WeekView cursor={cursor} selectedDate={selectedDate} eventsMap={eventsMap} today={today} onSelect={selectDate} />
        )}

        {view === 'list' && (
          <>
            <h3 className="lp-subhead">Upcoming ({upcomingList.length})</h3>
            {upcomingList.length === 0 && <p className="lp-empty">No upcoming events.</p>}
            <ul className="lp-list">
              {upcomingList.map(event => (
                <li key={event.id} className="lp-item">
                  <div className="lp-time">{formatDay(event.date)}<br />{formatTime(event.time)}</div>
                  <div className="lp-item-main">
                    <strong>{event.title}</strong>
                    <div className="lp-meta">
                      <span className={`lp-badge ${categoryClass(event.category)}`}>{event.category || 'Other'}</span>
                      {event.description && <span className="lp-muted">{event.description}</span>}
                    </div>
                  </div>
                  <div className="lp-actions">
                    <button className="lp-btn lp-btn-small" onClick={() => editEvent(event)}>Edit</button>
                    <button className="lp-btn lp-btn-small lp-btn-danger" onClick={() => deleteEvent(event)}>Delete</button>
                  </div>
                </li>
              ))}
            </ul>

            {pastList.length > 0 && (
              <details className="lp-details">
                <summary>Past events ({pastList.length})</summary>
                <ul className="lp-list">
                  {pastList.map(event => (
                    <li key={event.id} className="lp-item is-done">
                      <div className="lp-time">{formatDay(event.date)}<br />{formatTime(event.time)}</div>
                      <div className="lp-item-main"><strong>{event.title}</strong></div>
                      <div className="lp-actions">
                        <button className="lp-btn lp-btn-small lp-btn-danger" onClick={() => deleteEvent(event)}>Delete</button>
                      </div>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </section>

      {view !== 'list' && (
        <section className="panel">
          <div className="lp-list-head">
            <h3>{selectedDate === today ? 'Today' : formatDay(selectedDate, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
            <button
              className="lp-btn lp-btn-primary lp-btn-small"
              disabled={schedule.loading}
              onClick={() => schedule.run({ workspace: getWorkspaceSnapshot(), date: selectedDate })}
            >
              {schedule.loading ? 'Planning…' : '✧ Suggest my schedule'}
            </button>
          </div>

          {selectedEvents.length === 0 && <p className="lp-empty">No events on this day.</p>}
          <ul className="lp-list">
            {selectedEvents.map(event => (
              <EventRow key={event.id} event={event} onEdit={editEvent} onDelete={deleteEvent} />
            ))}
          </ul>

          <AiResult {...schedule} loadingText="Building your schedule…" onClose={schedule.reset} />
        </section>
      )}
    </main>
  );
}

export default Calendar;
