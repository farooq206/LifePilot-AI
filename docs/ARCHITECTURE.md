# Architecture

## Overview

LifePilot AI is a single-page React app talking to a FastAPI backend. The backend owns the AI integration (so the Gemini key never reaches the browser) and the SQLite database for chat history and memories. Productivity data (tasks, events, approvals, drafts, activity) lives in the browser and is passed to the AI as a snapshot.

```mermaid
flowchart TB
    subgraph Frontend
        P[Pages] --> H[useAiAction hook]
        P --> S[utils/storage]
        P --> A[utils/analytics<br/>pure functions]
        H --> R[utils/api]
        S --> LS[(localStorage)]
    end
    subgraph Backend
        M[main.py<br/>CORS + error handlers] --> RT[api/ routers]
        RT --> SV[services/]
        SV --> PR[prompts.py]
        SV --> WC[workspace_context.py]
        SV --> GM[gemini_service.py]
        SV --> DBL[database.py]
        DBL --> SQ[(SQLite)]
    end
    R -- HTTP JSON --> M
    GM -- HTTPS --> GEM[Gemini API]
```

## How a chat message flows

```mermaid
sequenceDiagram
    participant U as User
    participant F as Assistant page
    participant B as POST /api/chat
    participant D as SQLite
    participant G as Gemini

    U->>F: "What should I focus on today?"
    F->>F: getWorkspaceSnapshot() reads localStorage
    F->>B: message + conversation_id + workspace
    B->>D: load history (last 20 messages) and memories
    B->>B: build_workspace_context() then build_chat_prompt()
    B->>G: prompt
    G-->>B: reply
    B->>D: save question + answer (one transaction)
    B-->>F: reply + conversation_id
```

Important details:

- The conversation is only created **after** Gemini answers, so a failed request never leaves an empty chat behind.
- Only the last 20 messages are sent to the AI (all are still saved).
- The workspace section is **optional**: a request without it behaves like a plain assistant.

## Data model (SQLite)

```mermaid
erDiagram
    conversations ||--o{ messages : contains
    conversations {
        int id PK
        text title
        timestamp created_at
    }
    messages {
        int id PK
        int conversation_id FK
        text role
        text content
        timestamp created_at
    }
    user_memories {
        int id PK
        text memory
        timestamp created_at
    }
```

`messages.conversation_id` uses `ON DELETE CASCADE`, and foreign keys are enforced on every connection.

## Browser data (localStorage)

| Key | Shape |
|---|---|
| `lifepilot_tasks` | `{ id, title, priority, dueDate?, completed, createdAt?, completedAt? }` |
| `lifepilot_events` | `{ id, title, date, time, description, category }` |
| `lifepilot_approvals` | `{ id, title, description, status, source?, createdAt, decidedAt?, decisionNote?, history[] }` |
| `lifepilot_email_drafts` | `{ id, recipient, subject, body, updatedAt }` |
| `lifepilot_activity` | `{ id, action, category, details, timestamp }` (newest first, capped at 200) |

Older saved data without the newer optional fields still loads correctly.

## Key design decisions

1. **Snapshot instead of syncing.** Tasks and events were already working in `localStorage`. Sending a snapshot with each chat message gave the AI full awareness without rewriting working pages. Trade-off: data is per-browser. The next step is moving these tables into SQLite; `build_workspace_context()` would then read the database instead of a request body.
2. **Prompts in one module.** `services/prompts.py` holds every prompt as a pure function, so AI behaviour is readable and unit-tested.
3. **Pure analytics.** `utils/analytics.js`, `dates.js` and `reminders.js` have no React or browser dependencies, so they are unit-tested (including across time zones).
4. **Human in the loop.** The AI is read-only. Emails are never sent; the Email Assistant can only create an approval request.
5. **Typed errors.** `AIServiceError` carries an HTTP status (429 rate limit, 504 timeout, 503 unavailable). One handler in `main.py` turns it into a clean JSON message the UI displays.
6. **Local time everywhere.** The frontend sends the user's local time and UTC offset so "today" means the user's today, not the server's.

## Security notes

- The Gemini key lives only in `backend/.env` (git-ignored) or host environment variables. It is never sent to the browser.
- CORS is restricted to the origins in `CORS_ORIGINS`.
- Inputs are validated (length limits, required fields, date formats) and the AI prompt clips long text.
- React escapes all rendered text; AI output is rendered through `react-markdown` (no raw HTML).
- There is currently **no user authentication**: it is designed as a personal, single-user workspace. Add authentication before exposing a shared deployment.
