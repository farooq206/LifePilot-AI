import { useEffect, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { logActivity } from '../utils/activityLogger';
import { apiRequest } from '../utils/api';
import { readList, STORAGE_KEYS, writeList } from '../utils/storage';

const TONES = ['Professional', 'Friendly', 'Formal', 'Concise', 'Persuasive', 'Apologetic', 'Grateful'];

const EMPTY_REQUEST = { recipient: '', subject: '', purpose: '', tone: 'Professional' };

const asText = ({ subject, body }) => (subject ? `Subject: ${subject}\n\n${body}` : body);

const draftTime = draft =>
  draft.updatedAt ? new Date(draft.updatedAt).toLocaleString() : draft.savedAt || '';

function EmailAssistant() {
  const [request, setRequest] = useState(EMPTY_REQUEST);
  const [draft, setDraft] = useState({ subject: '', body: '' });
  const [currentDraftId, setCurrentDraftId] = useState(null);
  const [drafts, setDrafts] = useState(() => readList(STORAGE_KEYS.drafts));
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    writeList(STORAGE_KEYS.drafts, drafts);
  }, [drafts]);

  const visibleDrafts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return drafts
      .filter(item => !query
        || `${item.subject} ${item.recipient} ${item.body}`.toLowerCase().includes(query))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }, [drafts, search]);

  const say = (message, isError = false) => {
    setNotice(isError ? '' : message);
    setError(isError ? message : '');
  };

  async function generateEmail(event) {
    event?.preventDefault();

    if (!request.purpose.trim()) {
      say('Please describe what the email should be about.', true);
      return;
    }

    setLoading(true);
    say('');

    try {
      const data = await apiRequest('/ai/email', { method: 'POST', body: request });

      setDraft({ subject: request.subject.trim() || data.subject, body: data.body });
      setCurrentDraftId(null);
      logActivity('Email generated', 'Email', `${request.tone} tone`);
    } catch (err) {
      say(err.message, true);
    } finally {
      setLoading(false);
    }
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      say('Copied to clipboard.');
    } catch {
      say('Could not copy automatically. Select the text and copy it manually.', true);
    }
  }

  function saveDraft() {
    if (!draft.body.trim()) {
      say('Generate or write an email before saving.', true);
      return;
    }

    const now = new Date().toISOString();
    const base = { recipient: request.recipient, subject: draft.subject, body: draft.body, updatedAt: now };

    if (currentDraftId) {
      setDrafts(current => current.map(item => item.id === currentDraftId ? { ...item, ...base } : item));
      logActivity('Email draft updated', 'Email', draft.subject || 'Untitled Email');
      say('Draft updated.');
    } else {
      const id = Date.now();
      setDrafts(current => [{ id, ...base }, ...current]);
      setCurrentDraftId(id);
      logActivity('Email draft saved', 'Email', draft.subject || 'Untitled Email');
      say('Draft saved.');
    }
  }

  function openDraft(item) {
    setRequest(current => ({ ...current, recipient: item.recipient || '', subject: item.subject || '' }));
    setDraft({ subject: item.subject || '', body: item.body });
    setCurrentDraftId(item.id);
    say('Draft opened. You can edit it below.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function deleteDraft(item) {
    if (!window.confirm('Delete this draft?')) return;

    setDrafts(current => current.filter(entry => entry.id !== item.id));
    if (currentDraftId === item.id) setCurrentDraftId(null);
    logActivity('Email draft deleted', 'Email', item.subject || 'Untitled Email');
  }

  // Nothing is ever sent automatically: the user must approve it in the Approval Center.
  function requestApproval() {
    if (!draft.body.trim()) {
      say('Write or generate an email first.', true);
      return;
    }

    const now = new Date().toISOString();
    const title = `Send email: ${draft.subject || 'Untitled Email'}`;

    const approval = {
      id: Date.now(),
      title,
      description: `To: ${request.recipient || 'not specified'}\n\n${draft.body.slice(0, 400)}`,
      status: 'Pending',
      source: 'email',
      createdAt: now,
      history: [{ status: 'Pending', at: now, note: 'Requested from the Email Assistant' }],
    };

    writeList(STORAGE_KEYS.approvals, [approval, ...readList(STORAGE_KEYS.approvals)]);
    logActivity('Approval requested', 'Approvals', title);
    say('Approval requested. Open the Approvals page to review it. Nothing has been sent.');
  }

  const setField = key => event => setRequest(current => ({ ...current, [key]: event.target.value }));

  return (
    <main className="main-content">
      <PageHeader
        section="Email Assistant"
        title="Email Assistant"
        heading="Your AI email assistant"
        subtitle="Create, edit and save email drafts in the tone you need."
      />

      <section className="panel">
        <h3>Create an email</h3>

        <form className="lp-stack" onSubmit={generateEmail}>
          <div className="lp-form-row">
            <input className="lp-input lp-grow" type="email" placeholder="Recipient email (optional)"
                   value={request.recipient} maxLength={200} aria-label="Recipient email"
                   onChange={setField('recipient')} />
            <select className="lp-select" value={request.tone} onChange={setField('tone')} aria-label="Tone">
              {TONES.map(tone => <option key={tone}>{tone}</option>)}
            </select>
          </div>

          <input className="lp-input" placeholder="Subject (optional, the AI will suggest one)"
                 value={request.subject} maxLength={200} aria-label="Subject"
                 onChange={setField('subject')} />

          <textarea className="lp-input" rows={4} maxLength={2000} aria-label="What is the email about?"
                    placeholder="Example: Ask my professor for a two-day extension on the assignment…"
                    value={request.purpose} onChange={setField('purpose')} />

          <div>
            <button className="lp-btn lp-btn-primary" type="submit" disabled={loading}>
              {loading ? 'Writing…' : 'Generate email'}
            </button>
          </div>
        </form>

        {error && <p className="lp-error" role="alert">{error}</p>}
        {notice && <p className="lp-success" role="status">{notice}</p>}
      </section>

      {draft.body && (
        <section className="panel">
          <h3>{currentDraftId ? 'Editing saved draft' : 'Email draft'}</h3>

          <div className="lp-stack">
            <p className="lp-muted">To: {request.recipient || 'not specified'}</p>
            <input className="lp-input" value={draft.subject} placeholder="Subject" aria-label="Edit subject"
                   onChange={event => setDraft({ ...draft, subject: event.target.value })} />
            <textarea className="lp-input lp-editor" rows={12} value={draft.body} aria-label="Edit email body"
                      onChange={event => setDraft({ ...draft, body: event.target.value })} />

            <div className="lp-actions lp-wrap">
              <button className="lp-btn lp-btn-primary" onClick={() => copyText(asText(draft))}>Copy email</button>
              <button className="lp-btn" onClick={saveDraft}>{currentDraftId ? 'Update draft' : 'Save draft'}</button>
              <button className="lp-btn" onClick={generateEmail} disabled={loading}>Regenerate</button>
              <button className="lp-btn" onClick={requestApproval}>Request approval to send</button>
            </div>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="lp-list-head">
          <h3>Saved drafts ({drafts.length})</h3>
          <input className="lp-input" type="search" placeholder="Search drafts…" value={search}
                 aria-label="Search drafts" onChange={event => setSearch(event.target.value)} />
        </div>

        {drafts.length === 0 && <p className="lp-empty">No saved drafts yet.</p>}
        {drafts.length > 0 && visibleDrafts.length === 0 && <p className="lp-empty">No drafts match your search.</p>}

        <ul className="lp-list">
          {visibleDrafts.map(item => (
            <li key={item.id} className="lp-item">
              <div className="lp-item-main">
                <strong>{item.subject || 'Untitled Email'}</strong>
                <div className="lp-meta">
                  <span className="lp-muted">{item.recipient || 'No recipient'}</span>
                  <span className="lp-muted">{draftTime(item)}</span>
                </div>
              </div>
              <div className="lp-actions">
                <button className="lp-btn lp-btn-small" onClick={() => openDraft(item)}>Open</button>
                <button className="lp-btn lp-btn-small" onClick={() => copyText(asText(item))}>Copy</button>
                <button className="lp-btn lp-btn-small lp-btn-danger" onClick={() => deleteDraft(item)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="lp-disclaimer">
        LifePilot AI never sends emails by itself. Drafts stay here until you copy them or approve them in the Approval Center.
      </p>
    </main>
  );
}

export default EmailAssistant;
