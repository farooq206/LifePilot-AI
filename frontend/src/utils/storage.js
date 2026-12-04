// All localStorage access goes through here, so keys live in one place
// and a corrupted value can never crash a page.

export const STORAGE_KEYS = {
  tasks: 'lifepilot_tasks',
  events: 'lifepilot_events',
  approvals: 'lifepilot_approvals',
  drafts: 'lifepilot_email_drafts',
  activity: 'lifepilot_activity',
};

export function readList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function writeList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch (error) {
    console.error(`Unable to save ${key}:`, error);
  }
}
