
"""User-specific long-term memory storage."""

import re

from database.database import get_connection


def normalize_memory(text: str) -> str:
    """Normalize text to detect near-identical memories."""
    cleaned = re.sub(
        r"[^\w\s]",
        "",
        " ".join((text or "").casefold().split()),
    )
    return cleaned.strip()


def save_memory(user_id: int, memory: str) -> bool:
    """Save a memory for one user, rejecting duplicates."""
    memory = memory.strip()
    key = normalize_memory(memory)

    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT memory FROM user_memories
            WHERE user_id = ?
            """,
            (user_id,),
        ).fetchall()

        if any(normalize_memory(row["memory"]) == key for row in rows):
            return False

        connection.execute(
            """
            INSERT INTO user_memories (memory, user_id)
            VALUES (?, ?)
            """,
            (memory, user_id),
        )

        return True


def get_memories(user_id: int):
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, memory, created_at
            FROM user_memories
            WHERE user_id = ?
            ORDER BY id ASC
            """,
            (user_id,),
        ).fetchall()

        return [dict(row) for row in rows]


def update_memory(user_id: int, memory_id: int, memory: str) -> bool:
    with get_connection() as connection:
        cursor = connection.execute(
            """
            UPDATE user_memories
            SET memory = ?
            WHERE id = ? AND user_id = ?
            """,
            (memory.strip(), memory_id, user_id),
        )

        return cursor.rowcount > 0


def delete_memory(user_id: int, memory_id: int) -> bool:
    with get_connection() as connection:
        cursor = connection.execute(
            """
            DELETE FROM user_memories
            WHERE id = ? AND user_id = ?
            """,
            (memory_id, user_id),
        )

        return cursor.rowcount > 0
