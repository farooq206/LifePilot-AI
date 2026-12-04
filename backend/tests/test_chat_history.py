import unittest

from app.services import chat_history as history
from database import database
from tests.helpers import DatabaseTestCase


class ChatHistoryTests(DatabaseTestCase):
    def test_save_exchange_creates_conversation_with_two_messages(self):
        conversation_id = history.save_exchange(None, "Hello there", "Hi!")

        self.assertTrue(history.conversation_exists(conversation_id))
        messages = history.get_messages(conversation_id)
        self.assertEqual([m["role"] for m in messages], ["user", "assistant"])
        self.assertEqual(messages[1]["content"], "Hi!")

    def test_follow_up_goes_into_same_conversation(self):
        conversation_id = history.save_exchange(None, "first", "one")
        same_id = history.save_exchange(conversation_id, "second", "two")

        self.assertEqual(conversation_id, same_id)
        self.assertEqual(len(history.get_messages(conversation_id)), 4)
        self.assertEqual(len(history.get_conversations()), 1)

    def test_title_is_trimmed(self):
        conversation_id = history.save_exchange(None, "x" * 200, "ok")
        title = history.get_conversations()[0]["title"]
        self.assertEqual(len(title), 50)
        self.assertTrue(history.conversation_exists(conversation_id))

    def test_delete_removes_messages_too(self):
        conversation_id = history.save_exchange(None, "a", "b")
        self.assertTrue(history.delete_conversation(conversation_id))

        with database.get_connection() as connection:
            left = connection.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
        self.assertEqual(left, 0)
        self.assertFalse(history.delete_conversation(conversation_id))

    def test_unknown_conversation(self):
        self.assertFalse(history.conversation_exists(12345))
        self.assertEqual(history.get_messages(12345), [])


if __name__ == "__main__":
    unittest.main()
