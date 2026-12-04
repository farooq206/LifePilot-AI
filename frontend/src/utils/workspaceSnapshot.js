// Collects the user's saved workspace data so the AI can read it.
// Read-only: this never changes anything in localStorage.

import { pad } from './dates.js';
import { readList, STORAGE_KEYS } from './storage.js';

export function getWorkspaceSnapshot() {
  const now = new Date();

  return {
    // Local time, so "today" means the user's today
    now: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`,
    utc_offset_minutes: -now.getTimezoneOffset(),
    tasks: readList(STORAGE_KEYS.tasks),
    events: readList(STORAGE_KEYS.events),
    approvals: readList(STORAGE_KEYS.approvals),
    activity: readList(STORAGE_KEYS.activity).slice(0, 50),
  };
}
