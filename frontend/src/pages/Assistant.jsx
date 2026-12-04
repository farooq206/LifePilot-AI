
import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { API_URL } from '../config';
import { getWorkspaceSnapshot } from '../utils/workspaceSnapshot';
import '../App.css';

const WELCOME_MESSAGE = {
  role: 'assistant',
  text: 'Hello! I am LifePilot AI. How can I help you today?',
};

// Fix escaped Markdown characters returned by Gemini.
function formatMessage(text) {
  return text.replace(/\\([*_#`~])/g, '$1');
}

function Assistant() {
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [conversations, setConversations] = useState([]);

  async function loadConversations() {
    try {
      const response = await fetch(`${API_URL}/conversations`);
      if (!response.ok) throw new Error('Unable to load conversations.');

      setConversations(await response.json());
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
      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          conversation_id: conversationId,
          workspace: getWorkspaceSnapshot(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to get AI response.');
      }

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
      const response = await fetch(
        `${API_URL}/conversations/${id}/messages`
      );

      if (!response.ok) {
        throw new Error('Unable to open this conversation.');
      }

      const data = await response.json();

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
      const response = await fetch(
        `${API_URL}/conversations/${id}`,
        { method: 'DELETE' }
      );

      if (!response.ok) {
        throw new Error('Unable to delete conversation.');
      }

      if (conversationId === id) newChat();

      await loadConversations();
    } catch (error) {
      alert(error.message);
    }
  }

  const suggestions = [
    'Help me plan my day',
    'Create a study schedule',
    'How can I improve my productivity?',
    'Help me organize my tasks',
  ];

  return (
    <main className="main-content assistant-page">
      <header className="topbar">
        <div>
          <p className="breadcrumb">Workspace / AI Assistant</p>
          <h2>AI Assistant</h2>
        </div>

        <button
          className="clear-chat-button"
          onClick={newChat}
          disabled={loading}
        >
          + New Chat
        </button>
      </header>

      <div className="assistant-layout">
        <aside className="conversation-sidebar">
          <h3>Chat History</h3>

          <button
            className="new-chat-button"
            onClick={newChat}
            disabled={loading}
          >
            + Start New Chat
          </button>

          <div className="conversation-list">
            {conversations.length === 0 ? (
              <p>No conversations yet.</p>
            ) : (
              conversations.map(item => (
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
                    {item.title}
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
          </div>
        </aside>

        <section className="chat-container">
          <div className="assistant-welcome">
            <div className="assistant-icon">✦</div>
            <h1>Your personal AI assistant</h1>
            <p>Ask questions, organize your day and manage your work.</p>
          </div>

          <div className="chat-messages">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`chat-message ${message.role}`}
              >
                <div className="message-avatar">
                  {message.role === 'assistant' ? '✦' : 'You'}
                </div>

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
                <div className="message-avatar">✦</div>
                <div className="message-content">
                  <span>LifePilot AI</span>
                  <p>Thinking... Please wait.</p>
                </div>
              </div>
            )}
          </div>

          <div className="suggestion-area">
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
          </div>

          <form className="chat-input-area" onSubmit={sendMessage}>
            <input
              type="text"
              placeholder="Message your AI assistant..."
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
            Powered by Gemini AI. Conversations are saved in your database.
          </p>
        </section>
      </div>
    </main>
  );
}

export default Assistant;
