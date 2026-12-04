// Pure functions that turn saved workspace data into numbers for the UI.
// No React and no browser APIs here, so they are easy to unit test.

import { addDays, eventStamp, nowStamp, toDateString } from './dates.js';

export const PRIORITIES = ['High', 'Medium', 'Low'];
const PRIORITY_WEIGHT = { High: 0, Medium: 1, Low: 2 };

const weight = priority => PRIORITY_WEIGHT[priority] ?? 1;

// ---------- Tasks

export function dueStatus(task, today) {
  if (task.completed || !task.dueDate) return 'none';
  if (task.dueDate < today) return 'overdue';
  return task.dueDate === today ? 'today' : 'later';
}

export function taskStats(tasks, today) {
  const completed = tasks.filter(task => task.completed).length;
  const byPriority = { High: 0, Medium: 0, Low: 0 };
  let overdue = 0;
  let dueToday = 0;

  for (const task of tasks) {
    if (task.completed) continue;
    byPriority[task.priority in byPriority ? task.priority : 'Medium'] += 1;

    const status = dueStatus(task, today);
    if (status === 'overdue') overdue += 1;
    if (status === 'today') dueToday += 1;
  }

  return {
    total: tasks.length,
    completed,
    pending: tasks.length - completed,
    overdue,
    dueToday,
    percent: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
    byPriority,
  };
}

export function filterTasks(tasks, { search = '', status = 'all', priority = 'all' } = {}) {
  const query = search.trim().toLowerCase();

  return tasks.filter(task => {
    if (status === 'pending' && task.completed) return false;
    if (status === 'completed' && !task.completed) return false;
    if (priority !== 'all' && task.priority !== priority) return false;
    return !query || (task.title || '').toLowerCase().includes(query);
  });
}

export function sortTasks(tasks, mode = 'priority') {
  const list = [...tasks];
  const byDue = (a, b) => (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');

  if (mode === 'due') {
    return list.sort((a, b) => byDue(a, b) || weight(a.priority) - weight(b.priority));
  }
  if (mode === 'newest') return list.sort((a, b) => b.id - a.id);
  if (mode === 'title') return list.sort((a, b) => (a.title || '').localeCompare(b.title || ''));

  return list.sort((a, b) => weight(a.priority) - weight(b.priority) || byDue(a, b));
}

// ---------- Calendar

export function upcomingEvents(events, now = new Date(), days = 7) {
  const from = nowStamp(now);
  const until = `${toDateString(addDays(now, days))}T23:59`;

  return events
    .filter(event => event.date && event.time)
    .filter(event => eventStamp(event) >= from && eventStamp(event) <= until)
    .sort((a, b) => eventStamp(a).localeCompare(eventStamp(b)));
}

export function eventsByDate(events) {
  const map = {};

  for (const event of events) {
    if (!event.date) continue;
    (map[event.date] ||= []).push(event);
  }
  for (const list of Object.values(map)) {
    list.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }

  return map;
}

// ---------- Activity & productivity

const localDay = timestamp => {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? null : toDateString(date);
};

const isAction = (entry, text) => (entry.action || '').toLowerCase() === text;

// Last `days` days, oldest first, counting tasks completed / created per day.
export function weeklyActivity(activity, now = new Date(), days = 7) {
  const buckets = Array.from({ length: days }, (_, index) => {
    const date = addDays(now, index - (days - 1));
    return {
      date: toDateString(date),
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      completed: 0,
      created: 0,
      total: 0,
    };
  });
  const byDate = Object.fromEntries(buckets.map(bucket => [bucket.date, bucket]));

  for (const entry of activity) {
    const bucket = byDate[localDay(entry.timestamp)];
    if (!bucket) continue;

    bucket.total += 1;
    if (isAction(entry, 'task completed')) bucket.completed += 1;
    if (isAction(entry, 'task created')) bucket.created += 1;
  }

  return buckets;
}

export function activityInsights(activity, now = new Date()) {
  const week = weeklyActivity(activity, now, 7);
  const weekDates = new Set(week.map(day => day.date));
  const inWeek = activity.filter(entry => weekDates.has(localDay(entry.timestamp)));

  const categories = {};
  for (const entry of inWeek) {
    if (entry.category) categories[entry.category] = (categories[entry.category] || 0) + 1;
  }
  const [topName, topCount] = Object.entries(categories).sort((a, b) => b[1] - a[1])[0] || [];

  const busiest = [...week].sort((a, b) => b.total - a.total)[0];

  // Consecutive days (ending today, or yesterday if today has none yet) with a completed task
  const completedDays = new Set(
    activity.filter(entry => isAction(entry, 'task completed')).map(entry => localDay(entry.timestamp))
  );
  let streak = 0;
  let cursor = completedDays.has(toDateString(now)) ? now : addDays(now, -1);
  while (completedDays.has(toDateString(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    weekTotal: inWeek.length,
    weekCompleted: week.reduce((sum, day) => sum + day.completed, 0),
    todayTotal: week[week.length - 1].total,
    busiestDay: busiest && busiest.total > 0 ? busiest : null,
    topCategory: topName ? { name: topName, count: topCount } : null,
    streak,
  };
}

export function formatRelative(timestamp, now = new Date()) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';

  const minutes = Math.round((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h ago`;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

