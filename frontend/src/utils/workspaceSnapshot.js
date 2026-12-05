import { pad } from './dates.js';

export function getWorkspaceSnapshot(workspace) {
  const now = new Date();
  const data = workspace || {};
  return {
    now: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`,
    utc_offset_minutes: -now.getTimezoneOffset(),
    tasks: data.tasks || [],
    events: data.events || [],
    approvals: data.approvals || [],
    activity: (data.activity || []).slice(0, 50),
  };
}
