# Deployment guide

LifePilot AI is two pieces: a static React build and a FastAPI server. Any host that runs Python and any static host will do. Examples below use Render (backend) and Vercel or Netlify (frontend).

## Before you deploy

- [ ] `python -m unittest discover -s tests -t .` passes (from `backend/`)
- [ ] `npm test` and `npm run build` pass (from `frontend/`)
- [ ] `.env` is **not** committed (`git ls-files | grep .env` should only show `.env.example`)
- [ ] If your Gemini key was ever shared (zip, screenshot, chat), create a new one and revoke the old one

## 1. Backend

**Option A: Render / Railway (Python service)**

- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Environment variables:

| Variable | Value |
|---|---|
| `GEMINI_API_KEY` | your key |
| `APP_ENV` | `production` |
| `CORS_ORIGINS` | your frontend URL, e.g. `https://lifepilot-ai.vercel.app` |
| `LIFEPILOT_DB_PATH` | a path on a persistent disk, e.g. `/var/data/lifepilot.db` |

**Option B: Docker**

```bash
cd backend
docker build -t lifepilot-backend .
docker run -p 8000:8000 -v lifepilot-data:/data \
  -e GEMINI_API_KEY=your-key -e CORS_ORIGINS=https://your-frontend.example \
  lifepilot-backend
```

> **Persistence:** SQLite is a file. On hosts with temporary disks, chat history and memories reset on every deploy. Attach a persistent disk or volume and point `LIFEPILOT_DB_PATH` at it.

Check it works: open `https://your-backend/api/health`. You should see `"database": "ok"` and `"ai_configured": true`.

## 2. Frontend

- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_URL` = your backend URL (no trailing slash, no `/api`)

The app uses client-side routes. Add a rewrite so every path serves `index.html`:

- **Netlify:** create `frontend/public/_redirects` containing `/* /index.html 200`
- **Vercel:** create `frontend/vercel.json` containing `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`

## 3. Troubleshooting

| Symptom | Likely cause |
|---|---|
| "Cannot reach the LifePilot AI backend" | Wrong `VITE_API_URL`, or backend asleep / not running |
| Browser console shows a CORS error | Frontend URL is missing from `CORS_ORIGINS` (match scheme and host exactly) |
| Every AI request returns 503 | `GEMINI_API_KEY` missing or invalid; check `/api/health` |
| 429 "usage limit reached" | Free-tier quota; wait a minute or use a different model |
| Chats disappear after redeploy | No persistent disk for the database |
| Blank page on refresh at `/tasks` | Missing SPA rewrite (see above) |

## Known limitations

- Single user, no login. Do not share a public deployment with sensitive data.
- Tasks, events, approvals and drafts are stored per browser (`localStorage`).
