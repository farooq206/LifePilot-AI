import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  activityInsights, dueStatus, eventsByDate, filterTasks,
  formatRelative, sortTasks, taskStats, upcomingEvents, weeklyActivity,
} from './analytics.js';

const TODAY = '2026-12-03';
const NOW = new Date(2026, 11, 3, 14, 0); // Thu 3 Dec 2026, 2:00 PM local

const tasks = [
  { id: 1, title: 'Update docs', priority: 'Low', completed: true },
  { id: 2, title: 'Prepare notes', priority: 'Medium', completed: false },
  { id: 3, title: 'Review project', priority: 'High', completed: false },
  { id: 4, title: 'Pay fee', priority: 'Low', completed: false, dueDate: '2026-12-01' },
  { id: 5, title: 'Send report', priority: 'Medium', completed: false, dueDate: '2026-12-03' },
  { id: 6, title: 'Plan trip', priority: 'High', completed: false, dueDate: '2026-12-10' },
];

test('dueStatus', () => {
  assert.equal(dueStatus(tasks[3], TODAY), 'overdue');
  assert.equal(dueStatus(tasks[4], TODAY), 'today');
  assert.equal(dueStatus(tasks[5], TODAY), 'later');
  assert.equal(dueStatus(tasks[1], TODAY), 'none');
  assert.equal(dueStatus({ ...tasks[3], completed: true }, TODAY), 'none');
});

test('taskStats', () => {
  assert.deepEqual(taskStats(tasks, TODAY), {
    total: 6, completed: 1, pending: 5, overdue: 1, dueToday: 1, percent: 17,
    byPriority: { High: 2, Medium: 2, Low: 1 },
  });
  assert.equal(taskStats([], TODAY).percent, 0);
});

test('taskStats treats unknown priority as Medium', () => {
  const stats = taskStats([{ id: 1, title: 'x', priority: 'Weird', completed: false }], TODAY);
  assert.equal(stats.byPriority.Medium, 1);
});

test('filterTasks by search, status and priority', () => {
  assert.equal(filterTasks(tasks, { search: 'REPORT' }).length, 1);
  assert.equal(filterTasks(tasks, { status: 'completed' }).length, 1);
  assert.equal(filterTasks(tasks, { status: 'pending' }).length, 5);
  assert.equal(filterTasks(tasks, { priority: 'High' }).length, 2);
  assert.equal(filterTasks(tasks, { status: 'pending', priority: 'Low' }).length, 1);
  assert.equal(filterTasks(tasks).length, 6);
});

test('sortTasks by priority, due date, newest and title', () => {
  assert.deepEqual(sortTasks(tasks, 'priority').slice(0, 2).map(t => t.id), [6, 3]); // High: dated first
  assert.deepEqual(sortTasks(tasks, 'due').slice(0, 3).map(t => t.id), [4, 5, 6]);
  assert.equal(sortTasks(tasks, 'newest')[0].id, 6);
  assert.equal(sortTasks(tasks, 'title')[0].title, 'Pay fee');
  assert.equal(tasks[0].id, 1, 'does not mutate the original array');
});

const events = [
  { id: 1, title: 'Past', date: '2026-12-03', time: '09:00' },
  { id: 2, title: 'Later today', date: '2026-12-03', time: '16:00' },
  { id: 3, title: 'In 7 days', date: '2026-12-10', time: '23:00' },
  { id: 4, title: 'Too far', date: '2026-12-11', time: '08:00' },
  { id: 5, title: 'Tomorrow', date: '2026-12-04', time: '08:00' },
  { id: 6, title: 'Broken', date: '', time: '' },
];

test('upcomingEvents: future only, within window, sorted', () => {
  assert.deepEqual(upcomingEvents(events, NOW, 7).map(e => e.id), [2, 5, 3]);
});

test('eventsByDate groups and sorts', () => {
  const map = eventsByDate([...events].reverse());
  assert.deepEqual(map['2026-12-03'].map(e => e.id), [1, 2]);
  assert.equal(map[''], undefined);
});

// Build timestamps from LOCAL times so tests pass in any time zone.
const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h).toISOString();
const activity = [
  { action: 'Task completed', category: 'Tasks', timestamp: at(2026, 12, 3) },
  { action: 'Task completed', category: 'Tasks', timestamp: at(2026, 12, 3, 11) },
  { action: 'Task created', category: 'Tasks', timestamp: at(2026, 12, 3, 12) },
  { action: 'Task completed', category: 'Tasks', timestamp: at(2026, 12, 2) },
  { action: 'Event created', category: 'Calendar', timestamp: at(2026, 12, 1) },
  { action: 'Task completed', category: 'Tasks', timestamp: at(2026, 11, 20) }, // outside the week
  { action: 'Task completed', category: 'Tasks', timestamp: 'bad date' },
];

test('weeklyActivity buckets the last 7 days, oldest first', () => {
  const week = weeklyActivity(activity, NOW, 7);
  assert.equal(week.length, 7);
  assert.equal(week[0].date, '2026-11-27');
  assert.equal(week[6].date, '2026-12-03');
  assert.deepEqual(
    { c: week[6].completed, n: week[6].created, t: week[6].total },
    { c: 2, n: 1, t: 3 }
  );
  assert.equal(week[5].completed, 1);
  assert.equal(week.reduce((s, d) => s + d.total, 0), 5);
});

test('activityInsights', () => {
  const insights = activityInsights(activity, NOW);
  assert.equal(insights.weekTotal, 5);
  assert.equal(insights.weekCompleted, 3);
  assert.equal(insights.todayTotal, 3);
  assert.equal(insights.busiestDay.date, '2026-12-03');
  assert.deepEqual(insights.topCategory, { name: 'Tasks', count: 4 });
  assert.equal(insights.streak, 2); // 3 Dec and 2 Dec
});

test('streak continues from yesterday when nothing is done yet today', () => {
  const onlyYesterday = [{ action: 'Task completed', category: 'Tasks', timestamp: at(2026, 12, 2) }];
  assert.equal(activityInsights(onlyYesterday, NOW).streak, 1);
  assert.equal(activityInsights([], NOW).streak, 0);
  assert.equal(activityInsights([], NOW).busiestDay, null);
  assert.equal(activityInsights([], NOW).topCategory, null);
});

test('formatRelative', () => {
  assert.equal(formatRelative(new Date(NOW - 20 * 1000).toISOString(), NOW), 'just now');
  assert.equal(formatRelative(new Date(NOW - 5 * 60000).toISOString(), NOW), '5 min ago');
  assert.equal(formatRelative(new Date(NOW - 3 * 3600000).toISOString(), NOW), '3 h ago');
  assert.equal(formatRelative('nonsense', NOW), '');
});
