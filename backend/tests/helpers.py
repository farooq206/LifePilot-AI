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

    def tearDown(self):
        database.DATABASE_PATH = self._original_path
        self._tmp.cleanup()
