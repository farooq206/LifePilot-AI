# Demo script and viva preparation

## 5-minute demo

1. **Dashboard (30 s).** Show the completion ring, weekly chart and insights. Click *Generate AI briefing*. Point out it is built from real data.
2. **Tasks (60 s).** Add a High-priority task with yesterday's date. It turns red as *Overdue* and a reminder banner appears. Search, filter, sort. Click *Plan my tasks*.
3. **Calendar (60 s).** Add an event. Switch Month, Week, List. Select a day and click *Suggest my schedule*.
4. **AI Assistant (60 s).** Ask **"What should I focus on today?"**. The answer mentions the overdue task and today's event by name. Then say *"remember that I study Computer Science"* and ask *"what do I study?"*
5. **Email to Approval (45 s).** Generate an email in a Formal tone, edit it, save it, click *Request approval to send*. Open the Approval Center, add a note, approve, then show the history.
6. **Mobile (15 s).** Narrow the browser window to show the slide-in menu.

Have 2 to 3 tasks, 2 events and one pending approval ready beforehand.

## The one-minute pitch

> LifePilot AI is a personal Chief of Staff. Most chatbots don't know what you are working on. Mine reads your tasks, calendar, approvals and memories before answering, so it can tell you what to do next. It is read-only and never sends anything: sensitive actions need your explicit approval.

## Likely questions

**What problem does it solve?**
People manage tasks, calendar and email in separate tools, and generic chatbots have no context. LifePilot AI puts them together and gives the AI real context.

**How does the AI know about my tasks?**
The frontend sends a snapshot of the saved workspace with every chat message. The backend turns it into a text summary (`workspace_context.py`) and includes it in the prompt (`prompts.py`). The AI is instructed to answer only from that data.

**Why is the data in localStorage and not the database?**
Those pages were already working in localStorage, and the snapshot approach gave the AI full awareness without rewriting them. The limitation is that data is per browser. Moving it to SQLite is the next step; only the source of the snapshot would change.

**How do you prevent the AI from making things up?**
The prompt forbids inventing tasks, events or approvals, and supplies the real data. Empty sections are stated explicitly as empty.

**Can the AI change my data or send emails?**
No. It is read-only. The Email Assistant can only create an approval request; nothing is sent.

**How is long chat history handled?**
All messages are stored, but only the last 20 are sent to the model to control cost and latency.

**How do you handle AI failures?**
A typed `AIServiceError` maps to 429, 504 or 503, and one handler returns a clean message that the UI shows. A conversation is only saved after a successful answer.

**How do you handle time zones?**
The frontend sends local time and UTC offset. Activity timestamps are UTC and are converted to the user's local day. There are unit tests with different time zones.

**How is the API key protected?**
It stays on the server in `.env` (git-ignored). The browser never sees it.

**How did you test it?**
59 backend tests (database rollback and foreign keys, memory de-duplication, prompts, workspace summary, cleanup script, all endpoints with the AI mocked) and 22 frontend unit tests for dates, analytics and reminders. CI runs them on every push.

**What bugs did testing catch?**
The email subject parser failed on bold-formatted subjects such as `**Subject:** Hello`, which Gemini often returns. A test exposed it and it was fixed.

**Why FastAPI?**
Automatic validation with Pydantic, automatic API docs at `/docs`, and a clean structure of routers and services.

**Why SQLite?**
Zero setup and enough for a single-user app. The connection helper commits, rolls back and always closes, and the schema enforces foreign keys with cascade delete.

**How would you scale it?**
Move to PostgreSQL, add authentication, store productivity data server-side per user, and stream AI responses.

**What are the limitations?**
Single user with no login, per-browser productivity data, and dependence on the Gemini free-tier quota. All are listed openly in the README.

**What would you add next?**
User accounts, server-side sync of tasks and events, calendar import (Google Calendar), and real email sending behind the approval gate.

## Show-off points

- It cites your real data: ask about tasks by name.
- A duplicate memory is rejected ("already saved").
- Turn off the backend: the UI shows a friendly message instead of crashing.
- `/docs` shows the full interactive API.
- `python -m scripts.cleanup_db` previews cleanup before changing anything.
