
import { useEffect, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { STORAGE_KEYS } from '../utils/storage';
import '../App.css';

const STORAGE_KEY = STORAGE_KEYS.activity;

function Activity() {
  const [activities, setActivities] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  function loadActivities() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || '[]'
      );

      setActivities(Array.isArray(saved) ? saved : []);
    } catch {
      setActivities([]);
    }
  }

  useEffect(() => {
    window.addEventListener('storage', loadActivities);
    window.addEventListener('lifepilot:activity', loadActivities);

    return () => {
      window.removeEventListener('storage', loadActivities);
      window.removeEventListener('lifepilot:activity', loadActivities);
    };
  }, []);

  function clearActivities() {
    if (!window.confirm('Are you sure you want to clear all activity history?')) {
      return;
    }

    localStorage.removeItem(STORAGE_KEY);
    setActivities([]);
  }

  const categories = [
    'All',
    'Tasks',
    'Calendar',
    'Email',
    'Approvals',
    'Memory',
  ];

  const filteredActivities = useMemo(() => {
    return activities.filter(activity => {
      const matchesCategory =
        filter === 'All' || activity.category === filter;

      const text = `${activity.action} ${activity.details || ''}`.toLowerCase();

      const matchesSearch = text.includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [activities, filter, search]);

  function formatDate(timestamp) {
    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) return 'Unknown date';

    return date.toLocaleString();
  }

  return (
    <main className="main-content">
      <PageHeader
        section="Activity"
        title="Recent Activity"
        heading="Your activity history"
        subtitle="Track recent actions and updates across LifePilot AI."
      />

      <section className="panel activity-summary">
        <div>
          <h3>Total Activities</h3>
          <h2>{activities.length}</h2>
        </div>

        <button onClick={clearActivities} disabled={activities.length === 0}>
          Clear History
        </button>
      </section>

      <section className="panel">
        <h3>Activity History</h3>

        <input
          type="search"
          className="activity-search"
          placeholder="Search activities..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          aria-label="Search activities"
        />

        <div className="activity-filters">
          {categories.map(category => (
            <button
              key={category}
              className={filter === category ? 'primary-button' : ''}
              onClick={() => setFilter(category)}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="activity-list">
          {filteredActivities.length === 0 ? (
            <p>No activities found.</p>
          ) : (
            filteredActivities.map(activity => (
              <div className="managed-task activity-item" key={activity.id}>
                <div className="activity-content">
                  <strong>{activity.action}</strong>

                  {activity.details && <p>{activity.details}</p>}

                  <span className="activity-category">
                    {activity.category}
                  </span>

                  <p className="activity-date">
                    {formatDate(activity.timestamp)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}

export default Activity;
