import unittest

from app.services import chat_history, memory_service
from database import database
from scripts import cleanup_db
from tests.helpers import DatabaseTestCase


class CleanupTests(DatabaseTestCase):
    def _seed(self):
        with database.get_connection() as c:
            c.execute("INSERT INTO user_memories (memory) VALUES ('I like AI.')")
            c.execute("INSERT INTO user_memories (memory) VALUES ('i like ai')")
            c.execute("INSERT INTO user_memories (memory) VALUES ('My name is Asha')")
            c.execute("INSERT INTO conversations (title) VALUES ('empty chat')")
        chat_history.save_exchange(None, "Write a clear, professional email using these details", "Dear")
        chat_history.save_exchange(None, "What is my favorite subject?", "CS")
        chat_history.save_exchange(None, "What is my favorite subject?", "AI")

    def test_exact_duplicates_found(self):
        self._seed()
        rows = memory_service.get_memories()
        self.assertEqual(cleanup_db.exact_duplicate_memories(rows), [rows[1]["id"]])

    def test_preview_changes_nothing(self):
        self._seed()
        cleanup_db.run(apply=False, dedupe_chats=False, similarity=0)
        self.assertEqual(len(memory_service.get_memories()), 3)
        self.assertEqual(len(chat_history.get_conversations()), 4)

    def test_apply_cleans_and_backs_up(self):
        self._seed()
        cleanup_db.run(apply=True, dedupe_chats=False, similarity=0)

        self.assertEqual(len(memory_service.get_memories()), 2)
        titles = [c["title"] for c in chat_history.get_conversations()]
        self.assertEqual(titles, ["What is my favorite subject?"] * 2)
        backups = list((database.DATABASE_PATH.parent / "backups").glob("*.db"))
        self.assertEqual(len(backups), 1)

    def test_dedupe_chats_keeps_newest(self):
        self._seed()
        cleanup_db.run(apply=True, dedupe_chats=True, similarity=0)
        conversations = chat_history.get_conversations()
        self.assertEqual(len(conversations), 1)
        self.assertEqual(chat_history.get_messages(conversations[0]["id"])[1]["content"], "AI")

    def test_similarity_detects_near_duplicates(self):
        with database.get_connection() as c:
            c.execute("INSERT INTO user_memories (memory) VALUES ('My favorite subject is Computer Science, and I am interested in Artificial Intelligence.')")
            c.execute("INSERT INTO user_memories (memory) VALUES ('My favorite subject is Computer Science and AI.')")
        rows = memory_service.get_memories()
        delete, _ = cleanup_db.similar_memories(rows, 0.6, set())
        self.assertEqual(delete, [rows[1]["id"]])  # keeps the longer, more detailed one


if __name__ == "__main__":
    unittest.main()
