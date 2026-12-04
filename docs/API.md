# API reference

Base URL (local): `http://127.0.0.1:8000`. Interactive Swagger docs are served at `/docs`.

All endpoints accept and return JSON. Errors always look like:

```json
{ "detail": "Human-readable message" }
```

| Status | Meaning |
|---|---|
| 400 | Invalid input (empty, too long, bad date) |
| 404 | Conversation or memory not found |
| 422 | Request body missing a required field |
| 429 | Gemini usage limit reached |
| 500 | Unexpected server error |
| 503 | Gemini unavailable or `GEMINI_API_KEY` not set |
| 504 | Gemini timed out |

## Health

### `GET /api/health`
```json
{ "status": "success", "message": "Backend is healthy", "database": "ok", "ai_configured": true }
```

## AI Assistant

### `POST /api/chat`

| Field | Type | Notes |
|---|---|---|
| `message` | string | Required, 1 to 4000 characters |
| `conversation_id` | integer | Optional. Omit to start a new conversation |
| `workspace` | object | Optional workspace snapshot (see below) |

```json
{
  "message": "What should I focus on today?",
  "conversation_id": 3,
  "workspace": {
    "now": "2026-12-03T14:05",
    "utc_offset_minutes": 330,
    "tasks":     [{ "title": "Review project", "priority": "High", "completed": false, "dueDate": "2026-12-02" }],
    "events":    [{ "title": "Standup", "date": "2026-12-03", "time": "16:00", "category": "Meeting" }],
    "approvals": [{ "title": "Send status email", "status": "Pending" }],
    "activity":  [{ "action": "Task completed", "category": "Tasks", "details": "Fix bug", "timestamp": "2026-12-03T07:50:00Z" }]
  }
}
```
Response: `{ "reply": "...", "conversation_id": 3 }`

Messages starting with `remember that ...` also save the rest as a memory.

## Conversations

| Method | Path | Description |
|---|---|---|
| GET | `/api/conversations` | List conversations, newest first |
| GET | `/api/conversations/{id}/messages` | Messages of one conversation |
| DELETE | `/api/conversations/{id}` | Delete a conversation and its messages |

## Memories

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/api/memories` | | List memories |
| POST | `/api/memories` | `{ "memory": "..." }` | Create (max 500 chars). Returns `{ "duplicate": true }` and saves nothing if it already exists (ignores case and punctuation) |
| PUT | `/api/memories/{id}` | `{ "memory": "..." }` | Update |
| DELETE | `/api/memories/{id}` | | Delete |

## AI tools

These never create a conversation.

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/ai/tones` | | `{ "tones": ["Professional", ...] }` |
| POST | `/api/ai/email` | `{ "recipient", "subject", "purpose", "tone" }` | `{ "subject", "body" }` |
| POST | `/api/ai/plan-tasks` | `{ "workspace": {...}, "focus": "optional" }` | `{ "plan": "markdown" }` |
| POST | `/api/ai/schedule-day` | `{ "workspace": {...}, "date": "YYYY-MM-DD" }` | `{ "schedule": "markdown", "date": "..." }` |
| POST | `/api/ai/briefing` | `{ "workspace": {...} }` | `{ "briefing": "markdown" }` |
| POST | `/api/ai/summarize-approval` | `{ "title", "description", "status", "created_at", "note" }` | `{ "summary": "..." }` |

Email tones: Professional, Friendly, Formal, Concise, Persuasive, Apologetic, Grateful. An unknown tone falls back to Professional.

Example:
```bash
curl -X POST http://127.0.0.1:8000/api/ai/email \
  -H "Content-Type: application/json" \
  -d '{"purpose": "Ask my professor for a two-day extension", "tone": "Formal"}'
```
