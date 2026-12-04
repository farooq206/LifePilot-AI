"""Thin wrapper around the Gemini API with friendly, typed errors."""

import time

from google import genai
from google.genai import types

from app.core.config import GEMINI_API_KEY, GEMINI_MODEL, GEMINI_TIMEOUT_MS

client = None

if GEMINI_API_KEY:
    client = genai.Client(
        api_key=GEMINI_API_KEY,
        http_options=types.HttpOptions(
            timeout=GEMINI_TIMEOUT_MS,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )


class AIServiceError(Exception):
    """Raised when the AI cannot answer. Carries the HTTP status to return."""

    def __init__(self, message: str, status_code: int = 503):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def is_configured() -> bool:
    return client is not None


def _friendly_error(error: Exception) -> AIServiceError:
    text = str(error).lower()

    if "429" in text or "resource_exhausted" in text or "quota" in text:
        return AIServiceError(
            "The AI usage limit was reached. Please wait a minute and try again.",
            429,
        )

    if "timeout" in text or "timed out" in text or "deadline" in text:
        return AIServiceError("The AI took too long to respond. Please try again.", 504)

    return AIServiceError(
        "Gemini is temporarily unavailable. Please try again later.", 503
    )


def generate_ai_response(prompt: str) -> str:
    if client is None:
        raise AIServiceError(
            "Gemini API key is not configured. Add GEMINI_API_KEY to backend/.env.",
            503,
        )

    for attempt in range(2):
        try:
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
            )
            return response.text or "Please try asking again."

        except Exception as error:
            message = str(error)

            if ("503" in message or "unavailable" in message.lower()) and attempt == 0:
                print("Gemini is busy. Retrying once...")
                time.sleep(2)
                continue

            print("AI ERROR:", type(error).__name__, message[:300])
            raise _friendly_error(error) from error

    raise AIServiceError("Gemini is temporarily unavailable.", 503)
