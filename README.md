# LifePilot AI

**A personal staff for everyone.** LifePilot AI brings tasks, calendar events, email drafts, approvals, activity, memories, and AI planning into one private workspace per account—helping make everyday life admin easier to manage.

## Run it locally on Windows

You need Python 3.11+, Node.js 20+, and npm.

### 1. Start the backend

Open PowerShell in the project folder and run:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -c "from pathlib import Path; import secrets; p=Path('.env.example'); text=p.read_text(encoding='utf-8-sig'); text=text.replace('AUTH_SECRET_KEY=replace-with-a-unique-random-secret', 'AUTH_SECRET_KEY='+secrets.token_urlsafe(48)); Path('.env').write_text(text, encoding='utf-8')"
```

This creates a private local signing key. Keep `backend/.env` on your computer and never upload or share it. If `backend/.env` already exists, do not run `Copy-Item` or the key-generation command again unless you intend to recreate your local settings. The commands above assume you are creating the local environment for the first time.

Start the API:

```powershell
python -m uvicorn app.main:app --reload
```

The API runs at `http://127.0.0.1:8000`; its health check is `http://127.0.0.1:8000/api/health`.

### 2. Start the frontend

Open a second PowerShell window in the project folder:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite development server forwards `/api` requests to the local backend. Register a new account to get a private workspace. A downloaded source ZIP does not include local accounts or database files, so use **Register** before trying to log in.

The AI service uses Ollama. Local AI requests work when Ollama is running on the same computer. For hosted AI, configure an Ollama-compatible endpoint, model, and API key in the backend environment. The app reports provider errors instead of making up responses.

## Features

- Account registration, login, logout, and protected pages.
- A personal name on registration, shown in the workspace greeting.
- User-owned conversations and memories.
- Backend workspace storage for tasks, events, approvals, email drafts, and activity.
- AI chat, planning, schedule suggestions, briefings, email drafting, and approval summaries.
- Responsive dashboard and calendar views.
- Password hashes, HttpOnly session cookie, CSRF checks, and ownership-scoped API operations.

Legacy browser data is left in the browser and is not automatically imported into an account.

## Checks

Backend, from `backend/`:

```powershell
python -m pytest -v
```

Frontend, from `frontend/`:

```powershell
npm run check
```

## Deployment

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Production requires a persistent database volume, a private auth signing key, an allowed frontend origin, and a reachable hosted AI endpoint. Do not put secrets in frontend variables, Git, or chat.

**Created by MD Farooq Hussain**
