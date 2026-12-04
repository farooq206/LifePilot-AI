import { useEffect, useState } from 'react';
import { getReminders } from '../utils/reminders';
import { readList, STORAGE_KEYS } from '../utils/storage';

const DISMISSED_KEY = 'lifepilot_dismissed_reminders';
const NOTIFIED_KEY = 'lifepilot_notified_reminders';

const readSession = key => {
  try {
    return JSON.parse(sessionStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
};

const writeSession = (key, value) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable: reminders simply reappear
  }
};

// Shows upcoming events and due / overdue tasks at the top of every page.
function ReminderBanner() {
  const [reminders, setReminders] = useState([]);
  const [dismissed, setDismissed] = useState(() => readSession(DISMISSED_KEY));
  const [permission, setPermission] = useState(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  useEffect(() => {
    function refresh() {
      const next = getReminders(
        readList(STORAGE_KEYS.tasks),
        readList(STORAGE_KEYS.events)
      );
      setReminders(next);

      // Desktop notification, once per reminder, only if the user allowed it
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const notified = readSession(NOTIFIED_KEY);
        const fresh = next.filter(item => item.kind === 'event' && !notified.includes(item.id));

        fresh.forEach(item => new Notification('LifePilot AI', { body: item.text }));
        if (fresh.length) writeSession(NOTIFIED_KEY, [...notified, ...fresh.map(item => item.id)]);
      }
    }

    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener('storage', refresh);
    window.addEventListener('lifepilot:activity', refresh);

    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', refresh);
      window.removeEventListener('lifepilot:activity', refresh);
    };
  }, []);

  const visible = reminders.filter(item => !dismissed.includes(item.id));

  function dismiss(id) {
    const next = [...dismissed, id];
    setDismissed(next);
    writeSession(DISMISSED_KEY, next);
  }

  async function enableNotifications() {
    setPermission(await Notification.requestPermission());
  }

  if (visible.length === 0) return null;

  return (
    <div className="lp-reminders" role="region" aria-label="Reminders">
      {visible.slice(0, 3).map(item => (
        <div key={item.id} className={`lp-reminder ${item.urgent ? 'is-urgent' : ''}`}>
          <span>{item.kind === 'event' ? '⏰' : '⚑'} {item.text}</span>
          <button type="button" onClick={() => dismiss(item.id)} aria-label="Dismiss reminder">✕</button>
        </div>
      ))}

      {visible.length > 3 && <p className="lp-muted">+{visible.length - 3} more reminders</p>}

      {permission === 'default' && (
        <button type="button" className="lp-link" onClick={enableNotifications}>
          Enable desktop notifications for events
        </button>
      )}
    </div>
  );
}

export default ReminderBanner;
