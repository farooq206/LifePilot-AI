# Deployment guide

LifePilot AI uses a Vite/React frontend and a FastAPI backend. The repository has a Vercel rewrite that proxies `/api/*` to the Render API on the same site origin. This keeps browser session cookies first-party and avoids cross-site cookie issues.

## Before deployment

- Run `python -m pytest -v` from `backend/` and `npm run check` from `frontend/`.
- Keep `.env` and all credentials out of Git. `.env.example` is a template only.
- Back up the SQLite database before schema migrations.
- Do not import older browser data or ownerless database rows into an account automatically.

## Backend on Render

Create or update a Python web service with:

- **Root directory:** `backend`
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

Set these values in the Render service environment:

| Variable | Value |
|---|---|
| `APP_ENV` | `production` |
| `AUTH_SECRET_KEY` | A new, long random secret. Generate it locally with `python -c "import secrets; print(secrets.token_urlsafe(48))"`; paste it only into Render. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` |
| `CORS_ORIGINS` | Exact Vercel site origin, such as `https://life-pilot-ai-nine.vercel.app` |
| `LIFEPILOT_DB_PATH` | Path on a mounted persistent disk, such as `/var/data/lifepilot.db` |
| `OLLAMA_BASE_URL` | Reachable Ollama-compatible hosted endpoint; do not use `127.0.0.1` in production. |
| `OLLAMA_MODEL` | Model identifier supported by that endpoint. |
| `OLLAMA_API_KEY` | Provider key, if required; store only in Render. |
| `OLLAMA_TIMEOUT_SECONDS` | `180` or a provider-appropriate limit. |

Attach a Render persistent disk mounted at `/var/data` (or change the database path to the mount point). Render's temporary filesystem can lose SQLite data when the service restarts or deploys. Do not migrate production data until a verified backup and rollback copy exist.

The health endpoint is `/api/health`. It checks whether the database can be queried and whether the AI URL/model settings are present; it does not make a paid AI request.

## Frontend on Vercel

- **Root directory:** `frontend`
- **Build command:** `npm run build`
- **Output directory:** `dist`
- Keep `frontend/vercel.json`; its first rewrite sends `/api/*` to the backend and the second serves the single-page app for client routes.
- No `VITE_API_URL` is required with this same-origin proxy. Do not put backend or AI secrets in Vercel's `VITE_*` variables.

After deployment, verify register, login, refresh, logout, protected requests, and account isolation from the actual Vercel domain. The Render `CORS_ORIGINS` value must exactly match that frontend origin.

## Local run

Follow the Windows steps in the project README. The Vite dev server proxies `/api` to `http://127.0.0.1:8000`.

## Current data behavior

New workspace items, conversations, and memories are stored by the backend and scoped to the authenticated user. Existing unowned SQLite conversations/memories stay unassigned and hidden from accounts. Old localStorage data remains in the browser and is not imported automatically.
