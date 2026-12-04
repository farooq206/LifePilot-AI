import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getReminders } from './reminders.js';

const NOW = new Date(2026, 11, 3, 14, 0);

test('event within 30 minutes triggers a reminder; later or past ones do not', () => {
  const events = [
    { id: 1, title: 'Soon', date: '2026-12-03', time: '14:20' },
    { id: 2, title: 'Later', date: '2026-12-03', time: '16:00' },
    { id: 3, title: 'Started', date: '2026-12-03', time: '13:50' },
    { id: 4, title: 'Broken', date: '', time: '' },
  ];
  const reminders = getReminders([], events, NOW);
  assert.equal(reminders.length, 1);
  assert.match(reminders[0].text, /Soon.*in 20 min/);
  assert.equal(reminders[0].kind, 'event');
});

test('overdue and due-today tasks trigger reminders; completed or future ones do not', () => {
  const tasks = [
    { id: 1, title: 'Late', completed: false, dueDate: '2026-12-01' },
    { id: 2, title: 'Today', completed: false, dueDate: '2026-12-03' },
    { id: 3, title: 'Done', completed: true, dueDate: '2026-12-01' },
    { id: 4, title: 'Future', completed: false, dueDate: '2026-12-09' },
    { id: 5, title: 'No date', completed: false },
  ];
  const reminders = getReminders(tasks, [], NOW);
  assert.deepEqual(reminders.map(r => r.text), [
    'Task "Late" is overdue (due 2026-12-01)',
    'Task "Today" is due today',
  ]);
  assert.equal(reminders[0].urgent, true);
  assert.equal(reminders[1].urgent, false);
});

test('reminder ids are stable and include the day, so a dismissal lasts one day', () => {
  const task = [{ id: 7, title: 'T', completed: false, dueDate: '2026-12-03' }];
  assert.equal(getReminders(task, [], NOW)[0].id, getReminders(task, [], NOW)[0].id);
  assert.notEqual(
    getReminders(task, [], NOW)[0].id,
    getReminders(task, [], new Date(2026, 11, 4, 9, 0))[0]?.id
  );
});
