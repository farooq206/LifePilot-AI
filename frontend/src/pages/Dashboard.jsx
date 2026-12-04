import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AiResult from '../components/AiResult';
import ProgressRing from '../components/ProgressRing';
import WeeklyChart from '../components/WeeklyChart';
import { useAiAction } from '../hooks/useAiAction';
import {
  activityInsights, dueStatus, formatRelative, sortTasks, taskStats, upcomingEvents, weeklyActivity,
} from '../utils/analytics';
import { describeMinutes, formatDay, formatTime, minutesUntil, toDateString } from '../utils/dates';
import { readList, STORAGE_KEYS } from '../utils/storage';
import { getWorkspaceSnapshot } from '../utils/workspaceSnapshot';
import '../App.css';

const loadAll = () => ({
  tasks: readList(STORAGE_KEYS.tasks),
  events: readList(STORAGE_KEYS.events),
  approvals: readList(STORAGE_KEYS.approvals),
  drafts: readList(STORAGE_KEYS.drafts),
  activity: readList(STORAGE_KEYS.activity),
});

function Dashboard() {
  const [data, setData] = useState(loadAll);
  const briefing = useAiAction('/ai/briefing', 'briefing');

  useEffect(() => {
    const refresh = () => setData(loadAll());

    window.addEventListener('storage', refresh);
    window.addEventListener('lifepilot:activity', refresh);

    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('lifepilot:activity', refresh);
    };
  }, []);

  const now = new Date();
  const today = toDateString(now);
  const { tasks, events, approvals, drafts, activity } = data;

  const stats = taskStats(tasks, today);
  const pendingApprovals = approvals.filter(item => item.status === 'Pending');
  const upcoming = upcomingEvents(events, now, 7);
  const todayEvents = upcoming.filter(event => event.date === today);
  const week = weeklyActivity(activity, now, 7);
  const insights = activityInsights(activity, now);
  const topTasks = sortTasks(tasks.filter(task => !task.completed), 'priority').slice(0, 4);
  const maxPriority = Math.max(1, ...Object.values(stats.byPriority));

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const formattedDate = now.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  }).toUpperCase();

  const nextEvent = upcoming[0];

  return (
    <main className="main-content" id="dashboard">
      <header className="topbar">
        <div>
          <p className="breadcrumb">Workspace / Dashboard</p>
          <h2>Dashboard</h2>
        </div>
        <div className="topbar-right">
          <Link to="/activity" className="icon-button" aria-label="View activity">♧</Link>
          <div className="top-avatar">FH</div>
        </div>
      </header>

      <section className="welcome-section">
        <div>
          <p className="welcome-date">{formattedDate}</p>
          <h1>{greeting}, Farooq 👋</h1>
          <p>Here's what's happening with your productivity today.</p>
        </div>
        <Link to="/tasks" className="primary-button">+ Create task</Link>
      </section>

      <section className="stats-grid" aria-label="Productivity overview">
        <article className="stat-card">
          <p>Total Tasks</p>
          <h2>{stats.total}</h2>
          <span className="stat-note">{stats.percent}% completed</span>
        </article>
        <article className="stat-card">
          <p>Completed</p>
          <h2>{stats.completed}</h2>
          <span className="stat-note positive">Tasks completed</span>
        </article>
        <article className="stat-card">
          <p>Pending Tasks</p>
          <h2>{stats.pending}</h2>
          <span className="stat-note">{stats.overdue ? `${stats.overdue} overdue` : 'Needs your attention'}</span>
        </article>
        <article className="stat-card">
          <p>Upcoming Events</p>
          <h2>{upcoming.length}</h2>
          <span className="stat-note">{todayEvents.length} today · next 7 days</span>
        </article>
        <article className="stat-card">
          <p>Pending Approvals</p>
          <h2>{pendingApprovals.length}</h2>
          <span className="stat-note">Awaiting your decision</span>
        </article>
        <article className="stat-card">
          <p>Saved Email Drafts</p>
          <h2>{drafts.length}</h2>
          <span className="stat-note">Your saved drafts</span>
        </article>
      </section>

      <section className="lp-chart-grid" aria-label="Productivity analytics">
        <article className="panel">
          <h3>Task completion</h3>
          <div className="lp-ring-card">
            <ProgressRing percent={stats.percent} />
            <ul className="lp-legend">
              <li><strong>{stats.completed}</strong> completed</li>
              <li><strong>{stats.pending}</strong> pending</li>
              <li className={stats.overdue ? 'is-alert' : ''}><strong>{stats.overdue}</strong> overdue</li>
              <li><strong>{stats.dueToday}</strong> due today</li>
            </ul>
          </div>

          <h4 className="lp-subhead">Pending by priority</h4>
          {['High', 'Medium', 'Low'].map(priority => (
            <div className="lp-hbar" key={priority}>
              <span>{priority}</span>
              <div className="lp-hbar-track">
                <div className={`lp-hbar-fill priority-${priority.toLowerCase()}`}
                     style={{ width: `${(stats.byPriority[priority] / maxPriority) * 100}%` }} />
              </div>
              <strong>{stats.byPriority[priority]}</strong>
            </div>
          ))}
        </article>

        <article className="panel">
          <h3>Weekly productivity</h3>
          <p className="lp-muted">Tasks completed and created in the last 7 days</p>
          <WeeklyChart days={week} />
          <div className="lp-chart-key">
            <span><i className="lp-dot completed" /> Completed</span>
            <span><i className="lp-dot created" /> Created</span>
          </div>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel briefing-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-icon">✧</span>
              <h3>AI Daily Briefing</h3>
            </div>
            <span className="status-badge">Today</span>
          </div>

          <div className="briefing-content">
            <strong>{stats.pending === 0 ? 'All tasks are completed!' : 'Your productivity summary'}</strong>
            <p>
              You have completed {stats.completed} of {stats.total} tasks.
              {' '}{stats.pending} task(s){stats.overdue ? `, ${stats.overdue} overdue,` : ''} and {pendingApprovals.length}
              {' '}approval(s) need your attention.
              {nextEvent && ` Next event: ${nextEvent.title} ${describeMinutes(minutesUntil(nextEvent))}.`}
            </p>
          </div>

          <AiResult {...briefing} loadingText="Writing your briefing…" onClose={briefing.reset} />

          <div className="lp-actions lp-wrap">
            <button className="secondary-button" disabled={briefing.loading}
                    onClick={() => briefing.run({ workspace: getWorkspaceSnapshot() })}>
              {briefing.loading ? 'Writing…' : '✧ Generate AI briefing'}
            </button>
            <Link to="/assistant" className="secondary-button">Ask the AI Assistant →</Link>
          </div>
        </article>

        <article className="panel tasks-panel">
          <div className="panel-heading">
            <h3>Pending Tasks</h3>
            <Link to="/tasks">View all →</Link>
          </div>

          {topTasks.length === 0 && <p>No pending tasks. Great work!</p>}

          {topTasks.map(task => {
            const status = dueStatus(task, today);
            return (
              <div className="task-row" key={task.id}>
                <span className={`task-dot ${task.priority === 'High' ? 'green' : task.priority === 'Medium' ? 'yellow' : 'gray'}`} />
                <div>
                  <strong>{task.title}</strong>
                  <p>
                    {task.priority} priority
                    {status === 'overdue' && ' · Overdue'}
                    {status === 'today' && ' · Due today'}
                    {status === 'later' && ` · Due ${formatDay(task.dueDate)}`}
                  </p>
                </div>
                <span className="task-tag">{status === 'overdue' ? 'Overdue' : 'Pending'}</span>
              </div>
            );
          })}
        </article>

        <article className="panel schedule-panel">
          <div className="panel-heading">
            <h3>Upcoming Schedule</h3>
            <Link to="/calendar">View calendar →</Link>
          </div>

          {upcoming.length === 0 && <p>No upcoming events in the next 7 days.</p>}

          {upcoming.slice(0, 4).map(event => (
            <div className="schedule-row" key={event.id}>
              <div className="schedule-time">
                {formatTime(event.time)}
                <p>{event.date === today ? 'Today' : formatDay(event.date)}</p>
              </div>
              <div>
                <strong>{event.title}</strong>
                <p>{event.description || event.category || 'Scheduled event'}</p>
              </div>
            </div>
          ))}
        </article>

        <article className="panel activity-panel">
          <div className="panel-heading">
            <h3>Recent Activity</h3>
            <Link to="/activity">View all →</Link>
          </div>

          <div className="lp-insights">
            <div><strong>{insights.weekTotal}</strong><span>actions this week</span></div>
            <div><strong>{insights.streak}</strong><span>day streak</span></div>
            <div><strong>{insights.topCategory?.name || '–'}</strong><span>most active area</span></div>
          </div>

          {activity.length === 0 && <p>No recent activity yet.</p>}

          {activity.slice(0, 4).map(item => (
            <div className="activity-item" key={item.id}>
              <span className="activity-icon">✓</span>
              <div>
                <strong>{item.action}</strong>
                <p>{item.details || item.category}</p>
                <p>{formatRelative(item.timestamp)}</p>
              </div>
            </div>
          ))}
        </article>
      </section>

      <footer className="footer">LifePilot AI · Your Personal AI Chief of Staff</footer>
    </main>
  );
}

export default Dashboard;
