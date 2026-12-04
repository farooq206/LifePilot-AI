<<<<<<< HEAD
# LifePilot AI

**Your Personal AI Chief of Staff**

LifePilot AI is an AI-powered personal productivity assistant that helps users manage tasks, calendar events, email drafts, approvals, and daily activities from one workspace.

It combines a productivity dashboard with an AI assistant powered by Google Gemini. The assistant can use workspace information to provide relevant answers, summarize information, and help users plan their day.

> Ask "What should I focus on today?" and LifePilot AI can review your tasks, today's events, and pending approvals to suggest an organized plan.

## Features

### 1. AI Assistant
- Chat powered by Google Gemini.
- Uses workspace information to provide relevant responses.
- Supports saved memories.
- Maintains conversation history.
- Helps users plan and organize their work.

### 2. Dashboard
- Task completion statistics.
- Weekly productivity chart.
- Priority breakdown.
- Upcoming events.
- Activity insights and productivity streaks.
- AI-generated daily briefing.

### 3. Task Management
- Create, edit, and delete tasks.
- Set priorities and due dates.
- Highlight overdue tasks.
- Search, filter, and sort tasks.
- Track pending and completed tasks.
- AI-assisted task planning.

### 4. Calendar
- Month, week, and list views.
- Create and manage events.
- Event categories.
- Upcoming event countdown.
- Event reminders.
- AI schedule suggestions.

### 5. Email Assistant
- Generate email drafts using AI.
- Choose from seven writing tones.
- Edit generated drafts.
- Save, update, and search drafts.
- Copy email content.
- Request approval before sending.

### 6. Approval Center
- View pending, approved, and rejected requests.
- Approve or reject requests.
- Add decision notes.
- Reopen requests.
- View approval history.
- Generate AI summaries.

### 7. Activity History
- Track activities across the application.
- View approval and task-related activities.
- Search and filter activity records.

### 8. Memory Management
- Save important information for future conversations.
- View saved memories.
- Edit and delete memories.
- Prevent duplicate memories.

## Safety and User Control

LifePilot AI is designed with user control in mind.

- Email drafts are not automatically sent.
- Approval requests can be reviewed before a decision.
- Users can manage their saved memories.
- AI responses use available workspace information.
- Sensitive actions should remain under user control.

## Architecture

The project uses a React frontend, a FastAPI backend, SQLite for backend data, and Google Gemini for AI responses.

```mermaid
flowchart LR
    subgraph Browser["React Frontend"]
        UI["Dashboard, Tasks, Calendar, Email, Approvals, Activity, Memory, Assistant"]
        LS[("Browser localStorage")]
        UI <--> LS
    end

    subgraph Server["FastAPI Backend"]
        API["API Routers"]
        CTX["Workspace Context and Prompts"]
        DB[("SQLite Database")]
        API --> CTX
        API <--> DB
    end

    GEM["Google Gemini API"]

    UI -->|"Chat message and workspace data"| API
    CTX -->|"AI prompt"| GEM
    GEM -->|"AI response"| API
    API --> UI
```

More details are available in the architecture documentation: `docs/ARCHITECTURE.md`.

## Technology Stack

**Frontend**
- React 19
- React Router
- Vite
- JavaScript
- CSS
- React Markdown

**Backend**
- Python
- FastAPI
- Pydantic
- SQLite

**Artificial Intelligence**
- Google Gemini
- Google Gen AI SDK (`google-genai`)

**Testing and Quality**
- Python `unittest`
- Node.js test runner
- ESLint
- Vite production build
- GitHub Actions CI

## Project Structure

```text
LifePilot-AI/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   ├── api/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── services/
│   │
│   ├── database/
│   ├── scripts/
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── utils/
│   │   └── styles/
│   │
│   ├── package.json
│   └── .env.example
│
├── docs/
│
├── .github/
│   └── workflows/
│
└── README.md
```

## Getting Started

### Prerequisites

Install the following:

- Python 3.10 or later.
- Node.js 20 or later.
- npm.
- Google Gemini API key.

Get your API key from [Google AI Studio](https://aistudio.google.com/apikey).

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd LifePilot-AI
```

Replace `YOUR_GITHUB_REPOSITORY_URL` with your actual GitHub repository URL.

### 2. Backend Setup

Open a terminal:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment on Windows:

```powershell
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create your environment file:

```powershell
copy .env.example .env
```

Add your Gemini API key to `backend/.env`:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Start the backend:

```bash
python -m uvicorn app.main:app --reload
```

The backend will run at:

`http://127.0.0.1:8000`

API documentation:

`http://127.0.0.1:8000/docs`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the application:

`http://localhost:5173`

## Configuration

Backend environment variables are stored in `backend/.env`.

- `GEMINI_API_KEY` — Your Google Gemini API key.
- `GEMINI_MODEL` — Gemini model used by the application.
- `GEMINI_TIMEOUT_MS` — AI request timeout.
- `CORS_ORIGINS` — Allowed frontend origins.
- `APP_ENV` — Application environment.
- `LIFEPILOT_DB_PATH` — SQLite database location.

Never commit your `.env` files or expose API keys publicly.

The frontend can optionally use `VITE_API_URL` to configure the backend URL.

## Testing

### Backend Tests

Run from the `backend` directory:

```bash
python -m unittest discover -s tests -v
```

**Latest verified result: 59 tests passed.**

### Frontend Checks

Run from the `frontend` directory:

```bash
npm run check
```

This command runs:
- ESLint code checks.
- Frontend unit tests.
- Production build.

**Latest verified results:**
- ESLint passed.
- 22 frontend tests passed.
- Production build completed successfully.

## Data Storage

LifePilot AI uses two main storage locations.

**SQLite Database**
- Chat history.
- Conversation messages.
- Saved AI memories.

**Browser localStorage**
- Tasks.
- Calendar events.
- Approval requests.
- Email drafts.
- Activity history.

The AI assistant receives relevant workspace information when processing a chat message.

Moving all workspace data into a centralized database is a possible future improvement. This would make it easier to access data across multiple devices.

## Maintenance

The backend includes a database cleanup script.

Run from the `backend` directory:

```bash
python -m scripts.cleanup_db
```

For applying cleanup:

```bash
python -m scripts.cleanup_db --apply
```

Review the script's options before applying additional cleanup operations.

## Future Improvements

- Centralized database storage for workspace data.
- User authentication and personalized accounts.
- Cloud synchronization across devices.
- More AI-powered productivity features.
- Additional integrations with external services.
- Improved analytics and reporting.

## Documentation

Additional project documentation:

- Architecture and design decisions — `docs/ARCHITECTURE.md`
- API reference — `docs/API.md`
- Deployment guide — `docs/DEPLOYMENT.md`
- Demo script and viva preparation — `docs/VIVA.md`

---

**LifePilot AI — Your Personal AI Chief of Staff.**
=======
# LifePilot-AI
An AI-powered personal chief of staff that helps users manage tasks, schedules, reminders and communications.
>>>>>>> 0e538c5f6d693ae8bbd479596b9dc132bdafd290
