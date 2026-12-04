import { readList, STORAGE_KEYS, writeList } from './storage.js';

export function logActivity(action, category, details = '') {
  const activity = {
    id: Date.now() + Math.random(),
    action,
    category,
    details,
    timestamp: new Date().toISOString(),
  };

  writeList(STORAGE_KEYS.activity, [activity, ...readList(STORAGE_KEYS.activity)].slice(0, 200));

  window.dispatchEvent(new Event('lifepilot:activity'));
}
