import { useMemo, useState } from 'react';
import AiResult from '../components/AiResult';
import PageHeader from '../components/PageHeader';
import ProgressRing from '../components/ProgressRing';
import { useAiAction } from '../hooks/useAiAction';
import { useWorkspace, useWorkspaceCollection } from '../context/useWorkspace';
import { dueStatus, filterTasks, PRIORITIES, sortTasks, taskStats } from '../utils/analytics';
import { formatDay, toDateString } from '../utils/dates';
import { createId } from '../utils/id';
import { getWorkspaceSnapshot } from '../utils/workspaceSnapshot';

const EMPTY_FORM = { title: '', priority: 'Medium', dueDate: '' };

function DueBadge({ task, today }) {
  const status = dueStatus(task, today);
  if (status === 'none') return null;

  const text = status === 'overdue' ? `Overdue · ${formatDay(task.dueDate)}`
    : status === 'today' ? 'Due today'
    : `Due ${formatDay(task.dueDate)}`;

  return <span className={`lp-badge due-${status}`}>{text}</span>;
}

function Tasks() {
  const [tasks, setTasks] = useWorkspaceCollection('tasks');
  const { logActivity, tasks: workspaceTasks, events, approvals, activity } = useWorkspace();
  const workspace = { tasks: workspaceTasks, events, approvals, activity };
  const [form, setForm] = useState(EMPTY_FORM);
  const [filters, setFilters] = useState({ search: '', status: 'all', priority: 'all' });
  const [sortMode, setSortMode] = useState('priority');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [focus, setFocus] = useState('');
  const plan = useAiAction('/ai/plan-tasks', 'plan');


  const today = toDateString(new Date());
  const stats = taskStats(tasks, today);

  const visibleTasks = useMemo(
    () => sortTasks(filterTasks(tasks, filters), sortMode),
    [tasks, filters, sortMode]
  );

  function addTask(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) return;

    const task = {
      id: createId(),
      title,
      priority: form.priority,
      dueDate: form.dueDate,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    setTasks(current => [task, ...current]);
    logActivity('Task created', 'Tasks', `${title} (${task.priority} priority)`);
    setForm(EMPTY_FORM);
  }

  function toggleTask(task) {
    const completed = !task.completed;

    setTasks(current => current.map(item => item.id === task.id
      ? { ...item, completed, completedAt: completed ? new Date().toISOString() : null }
      : item));
    logActivity(completed ? 'Task completed' : 'Task reopened', 'Tasks', task.title);
  }

  function startEdit(task) {
    setEditingId(task.id);
    setEditForm({ title: task.title, priority: task.priority || 'Medium', dueDate: task.dueDate || '' });
  }

  function saveEdit(task) {
    const title = editForm.title.trim();
    if (!title) return;

    setTasks(current => current.map(item => item.id === task.id ? { ...item, ...editForm, title } : item));
    logActivity('Task updated', 'Tasks', title);
    setEditingId(null);
  }

  function deleteTask(task) {
    if (!window.confirm(`Delete "${task.title}"?`)) return;

    setTasks(current => current.filter(item => item.id !== task.id));
    logActivity('Task deleted', 'Tasks', task.title);
  }

  function clearCompleted() {
    const count = tasks.filter(task => task.completed).length;
    if (!count || !window.confirm(`Remove ${count} completed task(s)?`)) return;

    setTasks(current => current.filter(task => !task.completed));
    logActivity('Completed tasks cleared', 'Tasks', `${count} task(s) removed`);
  }

  const updateFilter = key => event => setFilters(current => ({ ...current, [key]: event.target.value }));

  return (
    <main className="main-content">
      <PageHeader
        section="Tasks"
        title="My Tasks"
        heading="Manage your tasks"
        subtitle="Add, organize and complete your work. Overdue tasks are highlighted."
      />

      <section className="lp-summary">
        <ProgressRing percent={stats.percent} size={96} />
        <div className="lp-summary-grid">
          <div><strong>{stats.total}</strong><span>Total</span></div>
          <div><strong>{stats.pending}</strong><span>Pending</span></div>
          <div><strong>{stats.completed}</strong><span>Completed</span></div>
          <div className={stats.overdue ? 'is-alert' : ''}><strong>{stats.overdue}</strong><span>Overdue</span></div>
          <div><strong>{stats.dueToday}</strong><span>Due today</span></div>
        </div>
      </section>

      <section className="panel">
        <h3>Add a task</h3>
        <form className="lp-form-row" onSubmit={addTask}>
          <input
            className="lp-input lp-grow"
            placeholder="What needs to be done?"
            value={form.title}
            maxLength={200}
            onChange={event => setForm({ ...form, title: event.target.value })}
            aria-label="Task title"
          />
          <select className="lp-select" value={form.priority} aria-label="Priority"
                  onChange={event => setForm({ ...form, priority: event.target.value })}>
            {PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}
          </select>
          <input
            className="lp-input"
            type="date"
            value={form.dueDate}
            aria-label="Due date (optional)"
            onChange={event => setForm({ ...form, dueDate: event.target.value })}
          />
          <button className="lp-btn lp-btn-primary" type="submit" disabled={!form.title.trim()}>
            Add task
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="lp-panel-head">
          <div>
            <h3>✧ AI task planning</h3>
            <p className="lp-muted">Get an ordered plan based on your real tasks, deadlines and calendar.</p>
          </div>
        </div>

        <div className="lp-form-row">
          <input
            className="lp-input lp-grow"
            placeholder="Optional: e.g. I only have 2 hours today"
            value={focus}
            maxLength={300}
            onChange={event => setFocus(event.target.value)}
            aria-label="Planning focus (optional)"
          />
          <button
            className="lp-btn lp-btn-primary"
            disabled={plan.loading || tasks.length === 0}
            onClick={() => plan.run({ workspace: getWorkspaceSnapshot(workspace), focus })}
          >
            {plan.loading ? 'Planning…' : 'Plan my tasks'}
          </button>
        </div>

        <AiResult {...plan} loadingText="Building your plan…" onClose={plan.reset} />
      </section>

      <section className="panel">
        <div className="lp-toolbar">
          <input
            className="lp-input lp-grow"
            type="search"
            placeholder="Search tasks…"
            value={filters.search}
            onChange={updateFilter('search')}
            aria-label="Search tasks"
          />
          <select className="lp-select" value={filters.status} onChange={updateFilter('status')} aria-label="Filter by status">
            <option value="all">All tasks</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
          </select>
          <select className="lp-select" value={filters.priority} onChange={updateFilter('priority')} aria-label="Filter by priority">
            <option value="all">Any priority</option>
            {PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}
          </select>
          <select className="lp-select" value={sortMode} onChange={event => setSortMode(event.target.value)} aria-label="Sort tasks">
            <option value="priority">Sort: Priority</option>
            <option value="due">Sort: Due date</option>
            <option value="newest">Sort: Newest</option>
            <option value="title">Sort: A–Z</option>
          </select>
        </div>

        <div className="lp-list-head">
          <h3>Tasks ({visibleTasks.length}{visibleTasks.length !== tasks.length ? ` of ${tasks.length}` : ''})</h3>
          <button className="lp-btn lp-btn-small" onClick={clearCompleted} disabled={stats.completed === 0}>
            Clear completed
          </button>
        </div>

        {tasks.length === 0 && <p className="lp-empty">No tasks yet. Add your first task above.</p>}
        {tasks.length > 0 && visibleTasks.length === 0 && <p className="lp-empty">No tasks match your filters.</p>}

        <ul className="lp-list">
          {visibleTasks.map(task => (
            <li key={task.id} className={`lp-item ${task.completed ? 'is-done' : ''}`}>
              {editingId === task.id ? (
                <div className="lp-form-row lp-grow">
                  <input className="lp-input lp-grow" value={editForm.title} maxLength={200} autoFocus
                         aria-label="Edit task title"
                         onChange={event => setEditForm({ ...editForm, title: event.target.value })} />
                  <select className="lp-select" value={editForm.priority} aria-label="Edit priority"
                          onChange={event => setEditForm({ ...editForm, priority: event.target.value })}>
                    {PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}
                  </select>
                  <input className="lp-input" type="date" value={editForm.dueDate} aria-label="Edit due date"
                         onChange={event => setEditForm({ ...editForm, dueDate: event.target.value })} />
                  <button className="lp-btn lp-btn-primary lp-btn-small" onClick={() => saveEdit(task)}>Save</button>
                  <button className="lp-btn lp-btn-small" onClick={() => setEditingId(null)}>Cancel</button>
                </div>
              ) : (
                <>
                  <input type="checkbox" className="lp-check" checked={task.completed}
                         onChange={() => toggleTask(task)} aria-label={`Mark "${task.title}" as done`} />
                  <div className="lp-item-main">
                    <strong>{task.title}</strong>
                    <div className="lp-meta">
                      <span className={`lp-badge priority-${(task.priority || 'Medium').toLowerCase()}`}>
                        {task.priority || 'Medium'}
                      </span>
                      <DueBadge task={task} today={today} />
                    </div>
                  </div>
                  <div className="lp-actions">
                    <button className="lp-btn lp-btn-small" onClick={() => startEdit(task)}>Edit</button>
                    <button className="lp-btn lp-btn-small lp-btn-danger" onClick={() => deleteTask(task)}>Delete</button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default Tasks;
