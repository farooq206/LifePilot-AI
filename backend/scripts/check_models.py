"""List the Gemini models your API key can use.  Run: python -m scripts.check_models"""

from google import genai
from app.core.config import GEMINI_API_KEY

if not GEMINI_API_KEY:
    print("Gemini API key is not configured.")
else:
    client = genai.Client(api_key=GEMINI_API_KEY)

    print("\nAvailable Gemini models:\n")

    for model in client.models.list():
        actions = model.supported_actions or []

        if "generateContent" in actions:
            print(model.name)
