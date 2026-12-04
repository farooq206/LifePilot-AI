// Works out which reminders to show right now. Pure, so it is unit tested.

import { describeMinutes, minutesUntil, toDateString } from './dates.js';
import { dueStatus } from './analytics.js';

export const EVENT_REMINDER_MINUTES = 30;

export function getReminders(tasks, events, now = new Date()) {
  const today = toDateString(now);
  const reminders = [];

  for (const event of events) {
    const minutes = minutesUntil(event, now);
    if (minutes === null || minutes < 0 || minutes > EVENT_REMINDER_MINUTES) continue;

    reminders.push({
      id: `event-${event.id}-${event.date}-${event.time}`,
      kind: 'event',
      urgent: true,
      text: `Event "${event.title}" starts ${describeMinutes(minutes)}`,
    });
  }

  for (const task of tasks) {
    const status = dueStatus(task, today);
    if (status !== 'overdue' && status !== 'today') continue;

    reminders.push({
      id: `task-${task.id}-${today}`,
      kind: 'task',
      urgent: status === 'overdue',
      text: status === 'overdue'
        ? `Task "${task.title}" is overdue (due ${task.dueDate})`
        : `Task "${task.title}" is due today`,
    });
  }

  return reminders;
}
