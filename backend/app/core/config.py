
"""Application settings for LifePilot AI."""

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BASE_DIR / ".env"

APP_ENV = os.getenv("APP_ENV", "development").lower()

load_dotenv(dotenv_path=ENV_FILE, override=APP_ENV != "production")

APP_NAME = "LifePilot AI"
DEBUG = APP_ENV != "production"

# Local Ollama AI configuration
OLLAMA_BASE_URL = os.getenv(
    "OLLAMA_BASE_URL",
    "http://127.0.0.1:11434"
).strip().rstrip("/")

OLLAMA_API_KEY = os.getenv(
    "OLLAMA_API_KEY",
    ""
).strip()

OLLAMA_MODEL = os.getenv(
    "OLLAMA_MODEL",
    "llama3.2:3b"
).strip()

OLLAMA_TIMEOUT_SECONDS = int(
    os.getenv("OLLAMA_TIMEOUT_SECONDS", "180")
)

# Frontend URLs allowed to access the backend
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

# Authentication settings
AUTH_SECRET_KEY = os.getenv("AUTH_SECRET_KEY", "").strip()

ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
)

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 128

# Cookies and JWTs must never run with a missing or weak signing key.
if len(AUTH_SECRET_KEY) < 32:
    raise RuntimeError(
        "AUTH_SECRET_KEY must contain at least 32 characters. Set it in the environment."
    )

# Credentialed CORS cannot safely use a wildcard origin.
if "*" in CORS_ORIGINS:
    raise RuntimeError("CORS_ORIGINS must list exact origins; wildcard CORS is not allowed.")

if APP_ENV == "production":
    if not any(origin.startswith("https://") for origin in CORS_ORIGINS):
        raise RuntimeError("Production CORS_ORIGINS must include the HTTPS frontend origin.")
    if OLLAMA_BASE_URL.lower().startswith(("http://127.0.0.1", "http://localhost")):
        raise RuntimeError("Production AI must use a hosted endpoint, not localhost.")
