import sqlite3
import unittest

from database import database
from tests.helpers import DatabaseTestCase


class DatabaseTests(DatabaseTestCase):
    def test_tables_are_created(self):
        with database.get_connection() as connection:
            names = {
                row["name"]
                for row in connection.execute(
                    "SELECT name FROM sqlite_master WHERE type = 'table'"
                )
            }
        self.assertTrue({"conversations", "messages", "user_memories"} <= names)

    def test_initialize_twice_is_safe(self):
        database.initialize_database()
        database.initialize_database()

    def test_failed_transaction_is_rolled_back(self):
        with self.assertRaises(RuntimeError):
            with database.get_connection() as connection:
                connection.execute("INSERT INTO user_memories (memory) VALUES ('temp')")
                raise RuntimeError("boom")

        with database.get_connection() as connection:
            count = connection.execute("SELECT COUNT(*) FROM user_memories").fetchone()[0]
        self.assertEqual(count, 0)

    def test_foreign_keys_are_enforced(self):
        with self.assertRaises(sqlite3.IntegrityError):
            with database.get_connection() as connection:
                connection.execute(
                    "INSERT INTO messages (conversation_id, role, content) VALUES (999, 'user', 'x')"
                )

    def test_connection_is_closed_after_use(self):
        with database.get_connection() as connection:
            pass
        with self.assertRaises(sqlite3.ProgrammingError):
            connection.execute("SELECT 1")


if __name__ == "__main__":
    unittest.main()
