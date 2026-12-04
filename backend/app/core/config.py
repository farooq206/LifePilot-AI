"""Application settings, read from backend/.env or real environment variables."""

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BASE_DIR / ".env"

APP_ENV = os.getenv("APP_ENV", "development").lower()

# Locally, .env wins over stale system variables. In production the
# hosting platform's real environment variables win instead.
load_dotenv(dotenv_path=ENV_FILE, override=APP_ENV != "production")

APP_NAME = "LifePilot AI"
DEBUG = APP_ENV != "production"

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
GEMINI_TIMEOUT_MS = int(os.getenv("GEMINI_TIMEOUT_MS", "20000"))

# Comma-separated list of frontend URLs allowed to call the API.
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
