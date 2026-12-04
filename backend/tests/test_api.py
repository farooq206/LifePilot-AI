"""
End-to-end API tests. The AI is mocked, so no API key or internet is needed.
Skipped automatically if FastAPI's test dependencies are not installed.
"""

import unittest
from unittest.mock import patch

try:
    from fastapi.testclient import TestClient

    from app.main import app
    from app.services.gemini_service import AIServiceError

    HAVE_FASTAPI = True
except Exception:  # pragma: no cover
    HAVE_FASTAPI = False

from tests.helpers import DatabaseTestCase

WORKSPACE = {
    "now": "2026-12-03T09:00",
    "utc_offset_minutes": 330,
    "tasks": [{"title": "Review project", "priority": "High", "completed": False}],
    "events": [{"title": "Standup", "date": "2026-12-03", "time": "10:00"}],
    "approvals": [],
    "activity": [],
}


@unittest.skipUnless(HAVE_FASTAPI, "fastapi test dependencies not installed")
class APITests(DatabaseTestCase):
    def setUp(self):
        super().setUp()
        self.client = TestClient(app, raise_server_exceptions=False)

    # --- health
    def test_health(self):
        data = self.client.get("/api/health").json()
        self.assertEqual(data["status"], "success")
        self.assertEqual(data["database"], "ok")

    # --- chat
    @patch("app.api.chat.generate_ai_response", return_value="Focus on the review.")
    def test_chat_creates_conversation_and_uses_workspace(self, mock_ai):
        response = self.client.post(
            "/api/chat", json={"message": "What should I focus on?", "workspace": WORKSPACE}
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["reply"], "Focus on the review.")

        prompt = mock_ai.call_args[0][0]
        self.assertIn("Review project", prompt)
        self.assertIn("Standup", prompt)

        messages = self.client.get(f"/api/conversations/{data['conversation_id']}/messages").json()
        self.assertEqual(len(messages), 2)

    @patch("app.api.chat.generate_ai_response", return_value="ok")
    def test_chat_follow_up_sends_history(self, mock_ai):
        first = self.client.post("/api/chat", json={"message": "first question"}).json()
        self.client.post(
            "/api/chat",
            json={"message": "second", "conversation_id": first["conversation_id"]},
        )
        self.assertIn("user: first question", mock_ai.call_args[0][0])

    def test_chat_validation(self):
        self.assertEqual(self.client.post("/api/chat", json={"message": "   "}).status_code, 400)
        self.assertEqual(self.client.post("/api/chat", json={"message": "x" * 5000}).status_code, 400)
        self.assertEqual(self.client.post("/api/chat", json={}).status_code, 422)
        self.assertEqual(
            self.client.post("/api/chat", json={"message": "hi", "conversation_id": 999}).status_code,
            404,
        )

    def test_ai_failure_returns_clean_error_and_saves_nothing(self):
        with patch("app.api.chat.generate_ai_response",
                   side_effect=AIServiceError("AI is busy", 503)):
            response = self.client.post("/api/chat", json={"message": "hello"})

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["detail"], "AI is busy")
        self.assertEqual(self.client.get("/api/conversations").json(), [])

    @patch("app.api.chat.generate_ai_response", return_value="ok")
    def test_remember_that_saves_memory_once(self, _):
        self.client.post("/api/chat", json={"message": "remember that I like tea"})
        self.client.post("/api/chat", json={"message": "Remember that I like tea."})
        memories = self.client.get("/api/memories").json()
        self.assertEqual(len(memories), 1)

    # --- memories
    def test_memory_crud_and_validation(self):
        self.assertEqual(self.client.post("/api/memories", json={"memory": " "}).status_code, 400)
        self.assertEqual(self.client.post("/api/memories", json={"memory": "x" * 501}).status_code, 400)

        self.assertFalse(self.client.post("/api/memories", json={"memory": "I like tea"}).json()["duplicate"])
        self.assertTrue(self.client.post("/api/memories", json={"memory": "i like tea."}).json()["duplicate"])

        memory_id = self.client.get("/api/memories").json()[0]["id"]
        self.assertEqual(self.client.put(f"/api/memories/{memory_id}", json={"memory": "I like coffee"}).status_code, 200)
        self.assertEqual(self.client.delete(f"/api/memories/{memory_id}").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/memories/{memory_id}").status_code, 404)

    # --- conversations
    @patch("app.api.chat.generate_ai_response", return_value="ok")
    def test_conversation_delete(self, _):
        conversation_id = self.client.post("/api/chat", json={"message": "hi"}).json()["conversation_id"]
        self.assertEqual(self.client.delete(f"/api/conversations/{conversation_id}").status_code, 200)
        self.assertEqual(self.client.get(f"/api/conversations/{conversation_id}/messages").status_code, 404)

    # --- AI tools
    @patch("app.api.ai_tools.generate_ai_response",
           return_value="Subject: Extension request\n\nDear Professor,\nMay I have more time?")
    def test_email_generation_does_not_create_a_chat(self, mock_ai):
        response = self.client.post(
            "/api/ai/email", json={"purpose": "ask for an extension", "tone": "Formal"}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["subject"], "Extension request")
        self.assertTrue(response.json()["body"].startswith("Dear Professor"))
        self.assertIn("Tone: Formal", mock_ai.call_args[0][0])
        self.assertEqual(self.client.get("/api/conversations").json(), [])

    def test_email_requires_purpose(self):
        self.assertEqual(self.client.post("/api/ai/email", json={"purpose": "  "}).status_code, 400)

    @patch("app.api.ai_tools.generate_ai_response", return_value="PLAN")
    def test_plan_schedule_briefing(self, mock_ai):
        body = {"workspace": WORKSPACE}
        self.assertEqual(self.client.post("/api/ai/plan-tasks", json=body).json(), {"plan": "PLAN"})
        self.assertEqual(self.client.post("/api/ai/briefing", json=body).json(), {"briefing": "PLAN"})

        schedule = self.client.post("/api/ai/schedule-day", json={**body, "date": "2026-12-04"}).json()
        self.assertEqual(schedule["date"], "2026-12-04")
        self.assertIn("Friday, 04 December 2026", mock_ai.call_args[0][0])

        bad = self.client.post("/api/ai/schedule-day", json={**body, "date": "tomorrow"})
        self.assertEqual(bad.status_code, 400)

    @patch("app.api.ai_tools.generate_ai_response", return_value="Looks routine.")
    def test_approval_summary(self, _):
        ok = self.client.post("/api/ai/summarize-approval", json={"title": "Buy laptop"})
        self.assertEqual(ok.json(), {"summary": "Looks routine."})
        self.assertEqual(self.client.post("/api/ai/summarize-approval", json={"title": " "}).status_code, 400)


if __name__ == "__main__":
    unittest.main()
