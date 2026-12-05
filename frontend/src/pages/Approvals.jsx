import { useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { useWorkspace, useWorkspaceCollection } from '../context/useWorkspace';
import { formatRelative } from '../utils/analytics';
import { apiRequest } from '../utils/api';
import { createId } from '../utils/id';

const STATUSES = ['Pending', 'Approved', 'Rejected'];
const TABS = ['All', ...STATUSES];

// Older saved requests may not have history yet, so fill in the gaps.
function normalize(item) {
  const createdAt = item.createdAt || (typeof item.id === 'number' ? new Date(item.id).toISOString() : new Date().toISOString());
  const status = STATUSES.includes(item.status) ? item.status : 'Pending';

  return {
    ...item,
    status,
    createdAt,
    history: Array.isArray(item.history) && item.history.length
      ? item.history
      : [{ status: 'Pending', at: createdAt, note: 'Request created' }],
  };
}

const when = iso => (iso ? new Date(iso).toLocaleString() : 'Unknown');

function Approvals() {
  const [storedItems, setItems] = useWorkspaceCollection('approvals');
  const items = useMemo(() => storedItems.map(normalize), [storedItems]);
  const { logActivity } = useWorkspace();
  const [form, setForm] = useState({ title: '', description: '' });
  const [tab, setTab] = useState('All');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const [notes, setNotes] = useState({});
  const [summaries, setSummaries] = useState({});


  const counts = useMemo(() => {
    const result = { All: items.length, Pending: 0, Approved: 0, Rejected: 0 };
    items.forEach(item => { result[item.status] += 1; });
    return result;
  }, [items]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items
      .filter(item => tab === 'All' || item.status === tab)
      .filter(item => !query || `${item.title} ${item.description || ''}`.toLowerCase().includes(query))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [items, tab, search]);

  // Every decision, newest first, across all requests
  const history = useMemo(() => items
    .flatMap(item => item.history.slice(1).map(entry => ({ ...entry, title: item.title, id: `${item.id}-${entry.at}` })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 15), [items]);

  function addRequest(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) return;

    const now = new Date().toISOString();
    const item = {
      id: createId(),
      title,
      description: form.description.trim(),
      status: 'Pending',
      source: 'manual',
      createdAt: now,
      history: [{ status: 'Pending', at: now, note: 'Request created' }],
    };

    setItems(current => [item, ...current]);
    logActivity('Approval requested', 'Approvals', title);
    setForm({ title: '', description: '' });
  }

  function changeStatus(item, status) {
    const now = new Date().toISOString();
    const note = (notes[item.id] || '').trim();
    const reopened = status === 'Pending';

    setItems(current => current.map(entry => entry.id === item.id ? {
      ...entry,
      status,
      decidedAt: reopened ? null : now,
      decisionNote: reopened ? '' : note,
      history: [...entry.history, { status, at: now, note: reopened ? 'Reopened for review' : note }],
    } : entry));

    setNotes(current => ({ ...current, [item.id]: '' }));
    logActivity(reopened ? 'Approval reopened' : `Request ${status.toLowerCase()}`, 'Approvals', item.title);
  }

  function removeItem(item) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;

    setItems(current => current.filter(entry => entry.id !== item.id));
    logActivity('Approval deleted', 'Approvals', item.title);
  }

  async function summarize(item) {
    setSummaries(current => ({ ...current, [item.id]: { loading: true } }));

    try {
      const data = await apiRequest('/ai/summarize-approval', {
        method: 'POST',
        body: {
          title: item.title,
          description: item.description || '',
          status: item.status,
          created_at: item.createdAt,
          note: item.decisionNote || '',
        },
      });
      setSummaries(current => ({ ...current, [item.id]: { text: data.summary } }));
    } catch (error) {
      setSummaries(current => ({ ...current, [item.id]: { error: error.message } }));
    }
  }

  return (
    <main className="main-content">
      <PageHeader
        section="Approvals"
        title="Approval Center"
        heading="Review and decide"
        subtitle="Nothing sensitive happens without your explicit approval."
      />

      <section className="lp-summary lp-summary-3">
        {STATUSES.map(status => (
          <button key={status} type="button" className={`lp-stat status-${status.toLowerCase()}`}
                  onClick={() => setTab(status)}>
            <strong>{counts[status]}</strong>
            <span>{status}</span>
          </button>
        ))}
      </section>

      <section className="panel">
        <h3>New approval request</h3>
        <form className="lp-form-row" onSubmit={addRequest}>
          <input className="lp-input lp-grow" placeholder="What needs your approval?" value={form.title}
                 maxLength={150} aria-label="Request title"
                 onChange={event => setForm({ ...form, title: event.target.value })} />
          <input className="lp-input lp-grow" placeholder="Details (optional)" value={form.description}
                 maxLength={500} aria-label="Request details"
                 onChange={event => setForm({ ...form, description: event.target.value })} />
          <button className="lp-btn lp-btn-primary" type="submit" disabled={!form.title.trim()}>Add request</button>
        </form>
      </section>

      <section className="panel">
        <div className="lp-toolbar">
          <div className="lp-segment" role="tablist" aria-label="Filter by status">
            {TABS.map(name => (
              <button key={name} role="tab" aria-selected={tab === name}
                      className={tab === name ? 'is-active' : ''} onClick={() => setTab(name)}>
                {name} ({counts[name]})
              </button>
            ))}
          </div>
          <input className="lp-input lp-grow" type="search" placeholder="Search requests…" value={search}
                 aria-label="Search requests" onChange={event => setSearch(event.target.value)} />
        </div>

        {items.length === 0 && <p className="lp-empty">No approval requests yet.</p>}
        {items.length > 0 && visible.length === 0 && <p className="lp-empty">No requests in this view.</p>}

        <ul className="lp-list">
          {visible.map(item => {
            const open = openId === item.id;
            const summary = summaries[item.id];

            return (
              <li key={item.id} className="lp-item lp-item-col">
                <div className="lp-item-row">
                  <div className="lp-item-main">
                    <strong>{item.title}</strong>
                    <div className="lp-meta">
                      <span className={`lp-badge status-${item.status.toLowerCase()}`}>{item.status}</span>
                      <span className="lp-muted">{formatRelative(item.createdAt)}</span>
                      {item.source === 'email' && <span className="lp-badge">From Email Assistant</span>}
                    </div>
                  </div>
                  <div className="lp-actions lp-wrap">
                    <button className="lp-btn lp-btn-small" aria-expanded={open}
                            onClick={() => setOpenId(open ? null : item.id)}>
                      {open ? 'Hide details' : 'Details'}
                    </button>
                    {item.status === 'Pending' ? (
                      <>
                        <button className="lp-btn lp-btn-small lp-btn-primary" onClick={() => changeStatus(item, 'Approved')}>Approve</button>
                        <button className="lp-btn lp-btn-small lp-btn-danger" onClick={() => changeStatus(item, 'Rejected')}>Reject</button>
                      </>
                    ) : (
                      <button className="lp-btn lp-btn-small" onClick={() => changeStatus(item, 'Pending')}>Reopen</button>
                    )}
                  </div>
                </div>

                {open && (
                  <div className="lp-detail">
                    {item.description
                      ? <p className="lp-prewrap">{item.description}</p>
                      : <p className="lp-muted">No details were provided.</p>}

                    <p className="lp-muted">Created: {when(item.createdAt)}</p>
                    {item.decidedAt && <p className="lp-muted">Decided: {when(item.decidedAt)}</p>}
                    {item.decisionNote && <p><strong>Note:</strong> {item.decisionNote}</p>}

                    {item.status === 'Pending' && (
                      <input className="lp-input" placeholder="Add a note to your decision (optional)"
                             value={notes[item.id] || ''} maxLength={300} aria-label="Decision note"
                             onChange={event => setNotes({ ...notes, [item.id]: event.target.value })} />
                    )}

                    <ol className="lp-timeline">
                      {item.history.map(entry => (
                        <li key={entry.at}>
                          <span className={`lp-badge status-${entry.status.toLowerCase()}`}>{entry.status}</span>
                          <span>{when(entry.at)}</span>
                          {entry.note && <em>{entry.note}</em>}
                        </li>
                      ))}
                    </ol>

                    <div className="lp-actions lp-wrap">
                      <button className="lp-btn lp-btn-small" disabled={summary?.loading} onClick={() => summarize(item)}>
                        {summary?.loading ? 'Summarizing…' : '✧ AI summary'}
                      </button>
                      <button className="lp-btn lp-btn-small lp-btn-danger" onClick={() => removeItem(item)}>Delete</button>
                    </div>

                    {summary?.text && <div className="lp-ai-result"><p>{summary.text}</p></div>}
                    {summary?.error && <p className="lp-error">{summary.error}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel">
        <h3>Approval history</h3>
        {history.length === 0 && <p className="lp-empty">Decisions you make will appear here.</p>}
        <ul className="lp-list">
          {history.map(entry => (
            <li key={entry.id} className="lp-item lp-approval-history-item">
              <span className={`lp-badge status-${entry.status.toLowerCase()}`}>{entry.status}</span>
              <div className="lp-item-main">
                <strong>{entry.title}</strong>
                {entry.note && <span className="lp-muted">{entry.note}</span>}
              </div>
              <span className="lp-muted">{when(entry.at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

export default Approvals;
