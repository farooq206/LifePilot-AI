// Small date helpers. Dates are handled as local "YYYY-MM-DD" strings,
// never as UTC, so "today" always means the user's today.

export const pad = number => String(number).padStart(2, '0');

export function toDateString(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateString(value) {
  const [year, month, day] = String(value || '').split('-').map(Number);
  if (!year || !month || !day) return null;

  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function addDays(date, days) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

// Weeks start on Monday.
export function startOfWeek(date) {
  const offset = (date.getDay() + 6) % 7;
  return addDays(date, -offset);
}

export function weekDays(date) {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

// 6 weeks x 7 days, beginning on the Monday on or before the 1st.
export function monthGrid(year, month) {
  const start = startOfWeek(new Date(year, month, 1));
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

// "YYYY-MM-DDTHH:MM" in local time, comparable as a plain string.
export function nowStamp(now = new Date()) {
  return `${toDateString(now)}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function eventStamp(event) {
  return `${event.date}T${event.time}`;
}

// "14:05" -> "2:05 PM"
export function formatTime(time) {
  const [hours, minutes] = String(time || '').split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return time || '';

  return `${hours % 12 || 12}:${pad(minutes)} ${hours >= 12 ? 'PM' : 'AM'}`;
}

export function formatDay(dateString, options = { weekday: 'short', day: 'numeric', month: 'short' }) {
  const date = parseDateString(dateString);
  return date ? date.toLocaleDateString('en-US', options) : dateString || '';
}

export function minutesUntil(event, now = new Date()) {
  const start = new Date(`${event.date}T${event.time}`);
  if (Number.isNaN(start.getTime())) return null;
  return Math.round((start.getTime() - now.getTime()) / 60000);
}

export function describeMinutes(minutes) {
  if (minutes <= 0) return 'now';
  if (minutes < 60) return `in ${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`;

  const days = Math.floor(hours / 24);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}
