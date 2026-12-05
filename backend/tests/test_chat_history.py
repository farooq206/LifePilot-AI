
import unittest

from app.services import chat_history as history
from database import database
from tests.helpers import DatabaseTestCase


class ChatHistoryTests(DatabaseTestCase):
    USER_ONE = 1
    USER_TWO = 2

    def test_save_exchange_creates_conversation_with_two_messages(self):
        conversation_id = history.save_exchange(
            self.USER_ONE, None, "Hello there", "Hi!"
        )

        self.assertTrue(
            history.conversation_exists(conversation_id, self.USER_ONE)
        )
        messages = history.get_messages(conversation_id, self.USER_ONE)
        self.assertEqual([m["role"] for m in messages], ["user", "assistant"])
        self.assertEqual(messages[1]["content"], "Hi!")

    def test_follow_up_goes_into_same_conversation(self):
        conversation_id = history.save_exchange(
            self.USER_ONE, None, "first", "one"
        )
        same_id = history.save_exchange(
            self.USER_ONE, conversation_id, "second", "two"
        )

        self.assertEqual(conversation_id, same_id)
        self.assertEqual(
            len(history.get_messages(conversation_id, self.USER_ONE)), 4
        )
        self.assertEqual(len(history.get_conversations(self.USER_ONE)), 1)

    def test_title_is_trimmed(self):
        conversation_id = history.save_exchange(
            self.USER_ONE, None, "x" * 200, "ok"
        )
        title = history.get_conversations(self.USER_ONE)[0]["title"]
        self.assertEqual(len(title), 50)
        self.assertTrue(
            history.conversation_exists(conversation_id, self.USER_ONE)
        )

    def test_delete_removes_messages_too(self):
        conversation_id = history.save_exchange(
            self.USER_ONE, None, "a", "b"
        )
        self.assertTrue(
            history.delete_conversation(conversation_id, self.USER_ONE)
        )

        with database.get_connection() as connection:
            left = connection.execute(
                "SELECT COUNT(*) FROM messages"
            ).fetchone()[0]

        self.assertEqual(left, 0)
        self.assertFalse(
            history.delete_conversation(conversation_id, self.USER_ONE)
        )

    def test_unknown_conversation(self):
        self.assertFalse(
            history.conversation_exists(12345, self.USER_ONE)
        )
        self.assertEqual(history.get_messages(12345, self.USER_ONE), [])

    def test_users_cannot_access_each_others_conversations(self):
        conversation_id = history.save_exchange(
            self.USER_ONE, None, "private message", "private reply"
        )

        self.assertEqual(history.get_conversations(self.USER_TWO), [])
        self.assertEqual(history.get_messages(conversation_id, self.USER_TWO), [])
        self.assertFalse(
            history.conversation_exists(conversation_id, self.USER_TWO)
        )
        self.assertFalse(
            history.delete_conversation(conversation_id, self.USER_TWO)
        )

        self.assertTrue(
            history.conversation_exists(conversation_id, self.USER_ONE)
        )


if __name__ == "__main__":
    unittest.main()
