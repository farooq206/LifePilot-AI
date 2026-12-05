"""LifePilot AI - FastAPI application entry point."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import ai_tools, auth, chat, conversations, memories, workspace
from app.core.config import APP_NAME, CORS_ORIGINS
from app.services.ai_service import AIServiceError, is_configured
from database.database import get_connection, initialize_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Tables are created automatically, no manual step needed.
    initialize_database()
    yield


app = FastAPI(
    title=f"{APP_NAME} API",
    description="Backend API for LifePilot AI - your personal Chief of Staff",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat.router)
app.include_router(auth.router)
app.include_router(conversations.router)
app.include_router(memories.router)
app.include_router(ai_tools.router)
app.include_router(workspace.router)

@app.exception_handler(AIServiceError)
async def ai_error_handler(request: Request, error: AIServiceError):
    return JSONResponse(status_code=error.status_code, content={"detail": error.message})


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, error: Exception):
    print("UNEXPECTED ERROR:", type(error).__name__, str(error)[:300])
    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong on the server. Please try again."},
    )


@app.get("/")
def home():
    return {"message": f"{APP_NAME} backend is running successfully!"}


@app.get("/api/health")
def health_check():
    try:
        with get_connection() as connection:
            connection.execute("SELECT 1")
        database = "ok"
    except Exception:
        database = "error"

    return {
        "status": "success" if database == "ok" else "degraded",
        "message": "Backend is healthy" if database == "ok" else "Database problem",
        "database": database,
        "ai_configured": is_configured(),
    }
