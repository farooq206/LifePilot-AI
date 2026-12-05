
"""AI service powered by Google Gemini."""

from google import genai

from app.core.config import GEMINI_API_KEY


class AIServiceError(Exception):
    """Raised when the AI cannot answer."""

    def __init__(self, message: str, status_code: int = 503):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def is_configured() -> bool:
    """Check whether the Gemini API key is configured."""
    return bool(GEMINI_API_KEY)


def generate_ai_response(prompt: str) -> str:
    """Generate a response using Google Gemini."""

    if not is_configured():
        raise AIServiceError("Gemini API key is not configured.", 503)

    try:
        client = genai.Client(api_key=GEMINI_API_KEY)

        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
        )

        reply = (response.text or "").strip()

        if not reply:
            raise AIServiceError(
                "Gemini returned an empty response. Please try again.",
                503,
            )

        return reply

    except AIServiceError:
        raise

    except Exception as error:
        print("GEMINI API ERROR:", type(error).__name__, str(error)[:300])
        raise AIServiceError(
            "Gemini could not generate a response. Please try again.",
            503,
        ) from error

