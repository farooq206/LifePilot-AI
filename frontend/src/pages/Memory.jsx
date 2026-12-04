
import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { API_URL } from '../config';
import { logActivity } from '../utils/activityLogger';

function Memory() {
  const [memories, setMemories] = useState([]);
  const [newMemory, setNewMemory] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Edit states
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [updating, setUpdating] = useState(false);

  const API = API_URL;

  async function loadMemories() {
    try {
      setError('');
      const response = await fetch(`${API}/memories`);

      if (!response.ok) {
        throw new Error('Could not load memories.');
      }

      const data = await response.json();
      setMemories(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function fetchMemories() {
      try {
        const response = await fetch(`${API}/memories`);

        if (!response.ok) {
          throw new Error('Could not load memories.');
        }

        const data = await response.json();

        if (active) {
          setMemories(data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchMemories();

    return () => {
      active = false;
    };
  }, [API]);

  const filteredMemories = memories.filter(item =>
    item.memory.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Add memory
  async function handleAddMemory(e) {
    e.preventDefault();

    if (!newMemory.trim()) return;

    try {
      setSaving(true);
      setError('');
      setNotice('');

      const response = await fetch(`${API}/memories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          memory: newMemory.trim()
        })
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.detail || 'Could not save memory.');
      }

      if (result.duplicate) {
        setNotice('You have already saved this memory.');
      } else {
        setNotice('Memory saved.');
        logActivity('Memory saved', 'Memory', newMemory.trim().slice(0, 80));
      }

      setNewMemory('');
      await loadMemories();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Start editing
  function handleEditClick(item) {
    setEditingId(item.id);
    setEditText(item.memory);
    setError('');
  }

  // Cancel editing
  function handleCancelEdit() {
    setEditingId(null);
    setEditText('');
  }

  // Update memory
  async function handleUpdateMemory(id) {
    if (!editText.trim()) {
      setError('Memory cannot be empty.');
      return;
    }

    try {
      setUpdating(true);
      setError('');

      const response = await fetch(`${API}/memories/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          memory: editText.trim()
        })
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || 'Could not update memory.');
      }

      logActivity('Memory updated', 'Memory', editText.trim().slice(0, 80));
      setEditingId(null);
      setEditText('');
      await loadMemories();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating(false);
    }
  }

  // Delete memory
  async function handleDeleteMemory(id) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this memory?'
    );

    if (!confirmed) return;

    try {
      setError('');

      const response = await fetch(`${API}/memories/${id}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Could not delete memory.');
      }

      if (editingId === id) {
        handleCancelEdit();
      }

      logActivity('Memory deleted', 'Memory');

      setMemories(previous =>
        previous.filter(item => item.id !== id)
      );
    } catch (err) {
      setError(err.message);
    }
  }

  function formatDate(date) {
    if (!date) return 'Date unavailable';

    const parsedDate = new Date(date.replace(' ', 'T') + 'Z');

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Date unavailable';
    }

    return parsedDate.toLocaleDateString();
  }

  return (
    <main className="main-content memory-page">
      <PageHeader
        section="Memory"
        title="Memory Management"
        heading="What LifePilot AI remembers"
        subtitle="Manage the information LifePilot AI remembers."
      />

      <div className="memory-summary">
        <h3>Saved Memories</h3>
        <h2>{memories.length}</h2>
        <p>Information saved for future conversations</p>
      </div>

      <div className="memory-form-card">
        <h3>Add a New Memory</h3>

        <form onSubmit={handleAddMemory}>
          <textarea
            value={newMemory}
            onChange={e => setNewMemory(e.target.value)}
            placeholder="Example: My favorite subject is Computer Science."
            maxLength={500}
          />

          <button type="submit" disabled={saving || !newMemory.trim()}>
            {saving ? 'Saving...' : 'Save Memory'}
          </button>
        </form>
      </div>

      {error && (
        <p className="memory-error" role="alert">
          {error}
        </p>
      )}

      {notice && !error && <p className="lp-success" role="status">{notice}</p>}

      <div className="memory-list-card">
        <h3>Your Memories</h3>

        <input
          type="text"
          className="memory-search"
          placeholder="Search your saved memories..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />

        {loading ? (
          <p>Loading memories...</p>
        ) : filteredMemories.length === 0 ? (
          <p>
            {memories.length === 0
              ? 'No memories saved yet.'
              : 'No matching memories found.'}
          </p>
        ) : (
          filteredMemories.map(item => (
            <div className="memory-item" key={item.id}>

              <div className="memory-content">

                {editingId === item.id ? (
                  <div className="memory-edit-form">
                    <textarea
                      value={editText}
                      onChange={e => setEditText(e.target.value)}
                      maxLength={500}
                    />

                    <div className="memory-edit-actions">
                      <button
                        type="button"
                        className="memory-save-edit"
                        onClick={() => handleUpdateMemory(item.id)}
                        disabled={updating || !editText.trim()}
                      >
                        {updating ? 'Updating...' : 'Save Changes'}
                      </button>

                      <button
                        type="button"
                        className="memory-cancel-edit"
                        onClick={handleCancelEdit}
                        disabled={updating}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p>{item.memory}</p>
                    <small>Saved memory</small>
                    <small className="memory-date">
                      Saved on {formatDate(item.created_at)}
                    </small>
                  </>
                )}

              </div>

              {editingId !== item.id && (
                <div className="memory-actions">
                  <button
                    type="button"
                    className="memory-edit"
                    onClick={() => handleEditClick(item)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="memory-delete"
                    onClick={() => handleDeleteMemory(item.id)}
                  >
                    Delete
                  </button>
                </div>
              )}

            </div>
          ))
        )}
      </div>
    </main>
  );
}

export default Memory;
