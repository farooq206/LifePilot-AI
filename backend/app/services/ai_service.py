
"""AI service powered by local Ollama or Ollama Cloud."""

import json
import socket
import urllib.error
import urllib.request

from app.core.config import (
    OLLAMA_API_KEY,
    OLLAMA_BASE_URL,
    OLLAMA_MODEL,
    OLLAMA_TIMEOUT_SECONDS,
)


class AIServiceError(Exception):
    """Raised when the AI cannot answer."""

    def __init__(self, message: str, status_code: int = 503):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def is_configured() -> bool:
    """Check whether the Ollama endpoint and model are configured."""
    return bool(OLLAMA_BASE_URL and OLLAMA_MODEL)


def generate_ai_response(prompt: str) -> str:
    """Generate a response using local Ollama or Ollama Cloud."""

    if not is_configured():
        raise AIServiceError("AI service is not configured correctly.", 503)

    payload = {
        "model": OLLAMA_MODEL,
        "messages": [
            {
                "role": "user",
                "content": prompt,
            }
        ],
        "stream": False,
    }

    headers = {"Content-Type": "application/json"}

    # Authentication is only required when using Ollama Cloud.
    if OLLAMA_API_KEY:
        headers["Authorization"] = f"Bearer {OLLAMA_API_KEY}"

    request = urllib.request.Request(
        url=f"{OLLAMA_BASE_URL.rstrip('/')}/api/chat",
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )

    try:
        with urllib.request.urlopen(
            request,
            timeout=OLLAMA_TIMEOUT_SECONDS,
        ) as response:
            result = json.loads(response.read().decode("utf-8"))

        message = result.get("message") or {}
        reply = (message.get("content") or "").strip()

        if not reply:
            raise AIServiceError(
                "The AI returned an empty response. Please try again.",
                503,
            )

        return reply

    except AIServiceError:
        raise

    except (socket.timeout, TimeoutError) as error:
        print("OLLAMA TIMEOUT:", str(error)[:300])
        raise AIServiceError(
            "The AI took too long to respond. Please try again.",
            504,
        ) from error

    except urllib.error.HTTPError as error:
        details = error.read().decode("utf-8", errors="replace")
        print("OLLAMA HTTP ERROR:", error.code, details[:300])
        raise AIServiceError(
            "The AI service returned an error. Check your Ollama configuration.",
            503,
        ) from error

    except urllib.error.URLError as error:
        print("OLLAMA CONNECTION ERROR:", str(error)[:300])
        raise AIServiceError(
            "Cannot connect to the AI service. Check your Ollama configuration.",
            503,
        ) from error

    except (json.JSONDecodeError, OSError, ValueError, TypeError, AttributeError) as error:
        print("OLLAMA ERROR:", type(error).__name__, str(error)[:300])
        raise AIServiceError(
            "Something went wrong while generating the AI response.",
            503,
        ) from error
