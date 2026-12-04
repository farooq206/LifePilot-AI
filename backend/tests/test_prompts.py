import unittest

from app.services import prompts


class ChatPromptTests(unittest.TestCase):
    def test_without_workspace_keeps_basic_assistant(self):
        text = prompts.build_chat_prompt("hello", [], [], "")
        self.assertIn("helpful personal productivity assistant", text)
        self.assertNotIn("CURRENT WORKSPACE", text)
        self.assertIn("No saved memories yet.", text)

    def test_with_workspace_becomes_chief_of_staff(self):
        text = prompts.build_chat_prompt("hi", [], [], "TASKS\n1 total")
        self.assertIn("Chief of Staff", text)
        self.assertIn("CURRENT WORKSPACE", text)
        self.assertIn("1 total", text)
        self.assertIn("never claim you did", text)

    def test_memories_are_included(self):
        text = prompts.build_chat_prompt("hi", [], [{"memory": "I like tea"}])
        self.assertIn("- I like tea", text)

    def test_history_is_capped_but_new_message_is_last(self):
        history = [{"role": "user", "content": f"m{i}"} for i in range(50)]
        text = prompts.build_chat_prompt("newest", history, [])
        body = text.split("CONVERSATION HISTORY:")[1]
        self.assertNotIn("m0\n", body)
        self.assertIn("m49", body)
        self.assertEqual(body.count("user: "), prompts.MAX_HISTORY_MESSAGES + 1)
        self.assertIn("user: newest", body)


class EmailPromptTests(unittest.TestCase):
    def test_tone_is_used(self):
        text = prompts.build_email_prompt("a@b.com", "", "ask for leave", "Friendly", [])
        self.assertIn("Tone: Friendly", text)
        self.assertIn("a@b.com", text)

    def test_unknown_tone_falls_back_to_professional(self):
        text = prompts.build_email_prompt("", "", "x", "Sarcastic", [])
        self.assertIn("Tone: Professional", text)

    def test_parse_subject_and_body(self):
        subject, body = prompts.parse_email_output("Subject: Leave request\n\nDear Sir,\nPlease approve.")
        self.assertEqual(subject, "Leave request")
        self.assertTrue(body.startswith("Dear Sir,"))

    def test_parse_markdown_subject(self):
        subject, body = prompts.parse_email_output("**Subject:** Hello\n\nBody text")
        self.assertEqual(subject, "Hello")
        self.assertEqual(body, "Body text")

    def test_parse_without_subject(self):
        subject, body = prompts.parse_email_output("Dear Sir,\nThanks.")
        self.assertEqual(subject, "")
        self.assertEqual(body, "Dear Sir,\nThanks.")

    def test_parse_code_fence(self):
        subject, body = prompts.parse_email_output("```\nSubject: Hi\n\nHello\n```")
        self.assertEqual(subject, "Hi")
        self.assertEqual(body, "Hello")

    def test_parse_empty(self):
        self.assertEqual(prompts.parse_email_output(""), ("", ""))


class OtherPromptTests(unittest.TestCase):
    def test_plan_includes_context_and_focus(self):
        text = prompts.build_plan_prompt("TASKS\nX", "only urgent", [])
        self.assertIn("TASKS\nX", text)
        self.assertIn("only urgent", text)

    def test_schedule_includes_day(self):
        text = prompts.build_schedule_prompt("CTX", "Friday, 04 December 2026", [])
        self.assertIn("Friday, 04 December 2026", text)
        self.assertIn("never move or invent events", text)

    def test_briefing_and_approval_prompts(self):
        self.assertIn("CTX", prompts.build_briefing_prompt("CTX", []))
        text = prompts.build_approval_summary_prompt("Buy laptop", "", "Pending", "", "")
        self.assertIn("Buy laptop", text)
        self.assertIn("No description provided", text)


if __name__ == "__main__":
    unittest.main()


class EmailSubjectEdgeCases(unittest.TestCase):
    def test_bold_label_variants_and_punctuation_kept(self):
        for raw, expected in [
            ("**Subject**: Re: Meeting (urgent)\n\nHi", "Re: Meeting (urgent)"),
            ("Subject: Is the lab open?\n\nHi", "Is the lab open?"),
            ("SUBJECT:Quick question\n\nHi", "Quick question"),
        ]:
            with self.subTest(raw=raw):
                self.assertEqual(prompts.parse_email_output(raw)[0], expected)
