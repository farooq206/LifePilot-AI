"""Shared test helpers."""

import tempfile
import unittest
from pathlib import Path

from database import database


class DatabaseTestCase(unittest.TestCase):
    """Runs every test against a fresh, temporary SQLite database."""

    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self._original_path = database.DATABASE_PATH
        database.DATABASE_PATH = Path(self._tmp.name) / "test.db"
        database.initialize_database()

        # Seed users required by SQLite foreign-key constraints.
        with database.get_connection() as connection:
            connection.executemany(
                """
                INSERT INTO users (id, email, password_hash)
                VALUES (?, ?, ?)
                """,
                [
                    (1, "user-one@example.test", "test-hash"),
                    (2, "user-two@example.test", "test-hash"),
                ],
            )

    def tearDown(self):
        database.DATABASE_PATH = self._original_path
        self._tmp.cleanup()