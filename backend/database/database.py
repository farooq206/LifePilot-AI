
"""SQLite connection helper and schema for LifePilot AI."""

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]

DATABASE_PATH = Path(
    os.getenv("LIFEPILOT_DB_PATH", BASE_DIR / "database" / "lifepilot.db")
)


@contextmanager
def get_connection():
    """Open a connection with automatic commit, rollback and close."""
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")

    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database():
    """Create tables and safely migrate existing databases."""
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)

    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                display_name TEXT NOT NULL DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        user_columns = {
            row["name"]
            for row in connection.execute("PRAGMA table_info(users)").fetchall()
        }

        if "display_name" not in user_columns:
            connection.execute("""
                ALTER TABLE users
                ADD COLUMN display_name TEXT NOT NULL DEFAULT ''
            """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS user_memories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                memory TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id INTEGER NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (conversation_id)
                    REFERENCES conversations(id)
                    ON DELETE CASCADE
            )
        """)

        # Existing ownership migrations.
        conversation_columns = {
            row["name"]
            for row in connection.execute(
                "PRAGMA table_info(conversations)"
            ).fetchall()
        }

        if "user_id" not in conversation_columns:
            connection.execute("""
                ALTER TABLE conversations
                ADD COLUMN user_id INTEGER
                REFERENCES users(id) ON DELETE CASCADE
            """)

        memory_columns = {
            row["name"]
            for row in connection.execute(
                "PRAGMA table_info(user_memories)"
            ).fetchall()
        }

        if "user_id" not in memory_columns:
            connection.execute("""
                ALTER TABLE user_memories
                ADD COLUMN user_id INTEGER
                REFERENCES users(id) ON DELETE CASCADE
            """)

        # New per-user workspace storage.
        connection.execute("""
            CREATE TABLE IF NOT EXISTS workspace_items (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                item_type TEXT NOT NULL CHECK (
                    item_type IN (
                        'tasks',
                        'events',
                        'approvals',
                        'drafts',
                        'activity'
                    )
                ),
                data TEXT NOT NULL CHECK (json_valid(data)),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        """)

        # Existing indexes.
        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_messages_conversation
            ON messages (conversation_id)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_conversations_user
            ON conversations (user_id)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_memories_user
            ON user_memories (user_id)
        """)

        # Workspace indexes.
        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_workspace_user_type
            ON workspace_items (user_id, item_type)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_workspace_updated
            ON workspace_items (user_id, updated_at)
        """)


if __name__ == "__main__":
    initialize_database()
    print(f"LifePilot AI database ready at {DATABASE_PATH}")
