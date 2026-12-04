import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays, describeMinutes, formatTime, minutesUntil, monthGrid,
  nowStamp, parseDateString, startOfWeek, toDateString, weekDays,
} from './dates.js';

test('toDateString and parseDateString round-trip in local time', () => {
  const date = new Date(2026, 11, 3, 23, 59);
  assert.equal(toDateString(date), '2026-12-03');
  assert.equal(toDateString(parseDateString('2026-12-03')), '2026-12-03');
});

test('parseDateString rejects bad input', () => {
  assert.equal(parseDateString(''), null);
  assert.equal(parseDateString('nope'), null);
  assert.equal(parseDateString(undefined), null);
});

test('addDays crosses month and year boundaries', () => {
  assert.equal(toDateString(addDays(new Date(2026, 11, 30), 3)), '2027-01-02');
  assert.equal(toDateString(addDays(new Date(2026, 2, 1), -1)), '2026-02-28');
});

test('weeks start on Monday', () => {
  // 3 Dec 2026 is a Thursday
  assert.equal(toDateString(startOfWeek(new Date(2026, 11, 3))), '2026-11-30');
  // a Sunday belongs to the week that started the previous Monday
  assert.equal(toDateString(startOfWeek(new Date(2026, 11, 6))), '2026-11-30');
  const days = weekDays(new Date(2026, 11, 3)).map(toDateString);
  assert.deepEqual([days[0], days[6]], ['2026-11-30', '2026-12-06']);
});

test('monthGrid has 42 days starting on a Monday and containing the whole month', () => {
  const grid = monthGrid(2026, 11); // December 2026
  assert.equal(grid.length, 42);
  assert.equal(grid[0].getDay(), 1);
  const days = grid.map(toDateString);
  assert.ok(days.includes('2026-12-01') && days.includes('2026-12-31'));
});

test('nowStamp is comparable as a string', () => {
  assert.equal(nowStamp(new Date(2026, 11, 3, 9, 5)), '2026-12-03T09:05');
  assert.ok('2026-12-03T09:05' < '2026-12-03T10:00');
});

test('formatTime', () => {
  assert.equal(formatTime('00:30'), '12:30 AM');
  assert.equal(formatTime('12:00'), '12:00 PM');
  assert.equal(formatTime('14:05'), '2:05 PM');
  assert.equal(formatTime('garbage'), 'garbage');
});

test('minutesUntil and describeMinutes', () => {
  const now = new Date(2026, 11, 3, 14, 0);
  assert.equal(minutesUntil({ date: '2026-12-03', time: '14:25' }, now), 25);
  assert.equal(minutesUntil({ date: '2026-12-03', time: '13:00' }, now), -60);
  assert.equal(minutesUntil({ date: '', time: '' }, now), null);

  assert.equal(describeMinutes(0), 'now');
  assert.equal(describeMinutes(25), 'in 25 min');
  assert.equal(describeMinutes(60), 'in 1 h');
  assert.equal(describeMinutes(130), 'in 2 h 10 min');
  assert.equal(describeMinutes(60 * 49), 'in 2 days');
});
