
import { useEffect, useState } from 'react';
import { useWorkspace } from '../context/useWorkspace';
import ReactMarkdown from 'react-markdown';
import { apiRequest } from '../utils/api';
import { getWorkspaceSnapshot } from '../utils/workspaceSnapshot';
import BrandMark from '../components/BrandMark';
import '../App.css';

const WELCOME_MESSAGE = {
  role: 'assistant',
  text: 'Hello! I am LifePilot AI. Ask me a question, explore an idea, or tell me what you would like to organize.',
};

// Fix escaped Markdown characters returned by Gemini.
function formatMessage(text) {
  return text.replace(/\\([*_#`~])/g, '$1');
}

function conversationDate(value) {
  if (!value) return 'Saved conversation';
  const date = new Date(`${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return 'Saved conversation';

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function Assistant() {
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [historySearch, setHistorySearch] = useState('');
  const [historyOpen, setHistoryOpen] = useState(true);
  const workspace = useWorkspace();

  async function loadConversations() {
    try {
      setConversations(await apiRequest('/conversations'));
    } catch (error) {
      console.error(error);
    }
  }

  useEffect(() => {
    loadConversations();
  }, []);

  async function sendMessage(e) {
    e.preventDefault();

    const message = input.trim();
    if (!message || loading) return;

    setMessages(prev => [...prev, { role: 'user', text: message }]);
    setInput('');
    setLoading(true);

    try {
      const data = await apiRequest('/chat', {
        method: 'POST',
        body: {
          message,
          conversation_id: conversationId,
          workspace: getWorkspaceSnapshot(workspace),
        },
      });

      setConversationId(data.conversation_id);

      setMessages(prev => [
        ...prev,
        { role: 'assistant', text: data.reply },
      ]);

      await loadConversations();
    } catch (error) {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: error.message || 'Unable to connect to LifePilot AI.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function newChat() {
    if (loading) return;

    setConversationId(null);
    setMessages([WELCOME_MESSAGE]);
    setInput('');
  }

  async function openConversation(id) {
    if (loading) return;

    try {
      const data = await apiRequest(`/conversations/${id}/messages`);

      setConversationId(id);
      setMessages(data.map(item => ({
        role: item.role,
        text: item.content,
      })));
      setInput('');
    } catch (error) {
      alert(error.message);
    }
  }

  async function removeConversation(id) {
    if (loading) return;

    if (!window.confirm('Delete this conversation?')) return;

    try {
      await apiRequest(`/conversations/${id}`, { method: 'DELETE' });

      if (conversationId === id) newChat();

      await loadConversations();
    } catch (error) {
      alert(error.message);
    }
  }

  const suggestions = [
    'Help me plan my day',
    'Explain a topic I am curious about',
    'Give me a simple explanation of a difficult idea',
    'Help me organize my tasks',
  ];

  const visibleConversations = conversations.filter(item =>
    item.title.toLowerCase().includes(historySearch.trim().toLowerCase())
  );

  return (
    <main className="main-content assistant-page">
      <header className="topbar">
        <div>
          <p className="breadcrumb">Workspace / AI Assistant</p>
          <h2>AI Assistant</h2>
        </div>
        <div className="assistant-header-actions">
          <button
            type="button"
            className="history-toggle"
            onClick={() => setHistoryOpen(open => !open)}
            aria-controls="conversation-history"
            aria-expanded={historyOpen}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
              <path d="M8 4v12M11 7h4M11 10h4M11 13h3" />
            </svg>
            {historyOpen ? 'Hide history' : 'Show history'}
          </button>
          <button
            type="button"
            className="clear-chat-button"
            onClick={newChat}
            disabled={loading}
          >
            + New chat
          </button>
        </div>
      </header>

      <div className={`assistant-layout ${historyOpen ? '' : 'history-hidden'}`}>
        {historyOpen && <aside className="conversation-sidebar" id="conversation-history">
          <div className="conversation-heading">
            <div>
              <h3>Chat history</h3>
              <span>{conversations.length} saved {conversations.length === 1 ? 'chat' : 'chats'}</span>
            </div>
          </div>

          <input
            className="conversation-search"
            type="search"
            value={historySearch}
            onChange={event => setHistorySearch(event.target.value)}
            placeholder="Search conversations"
            aria-label="Search chat history"
          />

          <div className="conversation-list">
            {conversations.length === 0 ? (
              <p className="conversation-empty">Your conversations will appear here.</p>
            ) : (
              visibleConversations.map(item => (
                <div
                  className={`conversation-item ${
                    conversationId === item.id ? 'active' : ''
                  }`}
                  key={item.id}
                >
                  <button
                    className="conversation-open"
                    onClick={() => openConversation(item.id)}
                    disabled={loading}
                  >
                    <span className="conversation-title">{item.title}</span>
                    <span className="conversation-date">{conversationDate(item.created_at)}</span>
                  </button>

                  <button
                    className="conversation-delete"
                    onClick={() => removeConversation(item.id)}
                    disabled={loading}
                    aria-label={`Delete ${item.title}`}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
            {conversations.length > 0 && visibleConversations.length === 0 && (
              <p className="conversation-empty">No conversations match that search.</p>
            )}
          </div>
        </aside>}

        <section className="chat-container">
          {messages.length === 1 && <div className="assistant-welcome">
            <BrandMark className="assistant-welcome-mark" />
            <h1>Your personal chief of staff</h1>
            <p>Ask LifePilot anything, or get help organizing your day and everyday tasks.</p>
          </div>}

          <div className="chat-messages">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`chat-message ${message.role}`}
              >
                {message.role === 'assistant' ? (
                  <BrandMark className="message-avatar message-brand-avatar" />
                ) : (
                  <div className="message-avatar">You</div>
                )}

                <div className="message-content">
                  <span>
                    {message.role === 'assistant' ? 'LifePilot AI' : 'You'}
                  </span>

                  {message.role === 'assistant' ? (
                    <div className="markdown-message">
                      <ReactMarkdown>
                        {formatMessage(message.text)}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p>{message.text}</p>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="chat-message assistant">
                <BrandMark className="message-avatar message-brand-avatar" />
                <div className="message-content">
                  <span>LifePilot AI</span>
                  <p>Thinking... Please wait.</p>
                </div>
              </div>
            )}
          </div>

          {messages.length === 1 && !input.trim() && <div className="suggestion-area">
            <p>Try asking:</p>

            <div className="suggestion-list">
              {suggestions.map((suggestion, index) => (
                <button
                  key={index}
                  onClick={() => setInput(suggestion)}
                  disabled={loading}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>}

          <form className="chat-input-area" onSubmit={sendMessage}>
            <input
              type="text"
              placeholder="Ask LifePilot anything..."
              value={input}
              onChange={e => setInput(e.target.value)}
              aria-label="Message your AI assistant"
              disabled={loading}
            />

            <button type="submit" disabled={!input.trim() || loading}>
              {loading ? 'Sending...' : 'Send ↑'}
            </button>
          </form>

          <p className="chat-disclaimer">
            Powered by your configured AI provider. Conversations are saved in your account.
          </p>
        </section>
      </div>
    </main>
  );
}

export default Assistant;
