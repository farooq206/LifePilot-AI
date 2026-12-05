
import unittest

from database import database
from scripts import cleanup_db
from tests.helpers import DatabaseTestCase


class CleanupTests(DatabaseTestCase):
    def _seed_legacy_data(self):
        """Create old records that have no assigned user."""
        with database.get_connection() as connection:
            connection.executemany(
                "INSERT INTO user_memories (memory) VALUES (?)",
                [
                    ("I like AI.",),
                    ("i like ai",),
                    ("My name is Asha",),
                ],
            )

            conversations = [
                ("empty chat", []),
                (
                    "Write a clear, professional email using these details",
                    [
                        ("user", "Write a clear, professional email"),
                        ("assistant", "Dear"),
                    ],
                ),
                (
                    "What is my favorite subject?",
                    [
                        ("user", "What is my favorite subject?"),
                        ("assistant", "CS"),
                    ],
                ),
                (
                    "What is my favorite subject?",
                    [
                        ("user", "What is my favorite subject?"),
                        ("assistant", "AI"),
                    ],
                ),
            ]

            for title, messages in conversations:
                cursor = connection.execute(
                    "INSERT INTO conversations (title) VALUES (?)",
                    (title,),
                )
                conversation_id = cursor.lastrowid

                connection.executemany(
                    """
                    INSERT INTO messages (conversation_id, role, content)
                    VALUES (?, ?, ?)
                    """,
                    [
                        (conversation_id, role, content)
                        for role, content in messages
                    ],
                )

    def _legacy_memories(self):
        with database.get_connection() as connection:
            rows = connection.execute(
                """
                SELECT id, memory
                FROM user_memories
                WHERE user_id IS NULL
                ORDER BY id
                """
            ).fetchall()
            return [dict(row) for row in rows]

    def _legacy_conversations(self):
        with database.get_connection() as connection:
            rows = connection.execute(
                """
                SELECT id, title
                FROM conversations
                WHERE user_id IS NULL
                ORDER BY id
                """
            ).fetchall()
            return [dict(row) for row in rows]

    def test_exact_duplicates_found(self):
        self._seed_legacy_data()
        rows = self._legacy_memories()

        self.assertEqual(
            cleanup_db.exact_duplicate_memories(rows),
            [rows[1]["id"]],
        )

    def test_preview_changes_nothing(self):
        self._seed_legacy_data()

        cleanup_db.run(apply=False, dedupe_chats=False, similarity=0)

        self.assertEqual(len(self._legacy_memories()), 3)
        self.assertEqual(len(self._legacy_conversations()), 4)

    def test_apply_cleans_and_backs_up(self):
        self._seed_legacy_data()

        cleanup_db.run(apply=True, dedupe_chats=False, similarity=0)

        self.assertEqual(len(self._legacy_memories()), 2)

        titles = [
            conversation["title"]
            for conversation in self._legacy_conversations()
        ]
        self.assertEqual(
            titles,
            [
                "What is my favorite subject?",
                "What is my favorite subject?",
            ],
        )

        backups = list(
            (database.DATABASE_PATH.parent / "backups").glob("*.db")
        )
        self.assertEqual(len(backups), 1)

    def test_dedupe_chats_keeps_newest(self):
        self._seed_legacy_data()

        cleanup_db.run(apply=True, dedupe_chats=True, similarity=0)

        conversations = self._legacy_conversations()
        self.assertEqual(len(conversations), 1)

        with database.get_connection() as connection:
            messages = connection.execute(
                """
                SELECT content
                FROM messages
                WHERE conversation_id = ?
                ORDER BY id
                """,
                (conversations[0]["id"],),
            ).fetchall()

        self.assertEqual(messages[1]["content"], "AI")

    def test_similarity_detects_near_duplicates(self):
        with database.get_connection() as connection:
            connection.executemany(
                "INSERT INTO user_memories (memory) VALUES (?)",
                [
                    (
                        "My favorite subject is Computer Science, "
                        "and I am interested in Artificial Intelligence.",
                    ),
                    (
                        "My favorite subject is Computer Science and AI.",
                    ),
                ],
            )

        rows = self._legacy_memories()
        delete, _ = cleanup_db.similar_memories(rows, 0.6, set())

        self.assertEqual(delete, [rows[1]["id"]])

    def test_cleanup_preserves_user_owned_data(self):
        self._seed_legacy_data()

        with database.get_connection() as connection:
            connection.execute(
                """
                INSERT INTO user_memories (memory, user_id)
                VALUES (?, ?)
                """,
                ("My private memory", 1),
            )

        cleanup_db.run(apply=True, dedupe_chats=False, similarity=0)

        with database.get_connection() as connection:
            memory = connection.execute(
                """
                SELECT memory
                FROM user_memories
                WHERE user_id = 1
                """
            ).fetchone()

        self.assertIsNotNone(memory)
        self.assertEqual(memory["memory"], "My private memory")


if __name__ == "__main__":
    unittest.main()
