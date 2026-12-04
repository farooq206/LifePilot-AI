"""Long-term memory storage (facts the user wants LifePilot AI to remember)."""

import re

from database.database import get_connection


def normalize_memory(text: str) -> str:
    """Lower-case, drop punctuation and extra spaces so near-identical
    memories ("I like AI." / "i like ai") are treated as the same."""
    cleaned = re.sub(r"[^\w\s]", "", " ".join((text or "").casefold().split()))
    return cleaned.strip()


def save_memory(memory: str) -> bool:
    """Save a memory. Returns False (and saves nothing) if it already exists."""
    memory = memory.strip()
    key = normalize_memory(memory)

    with get_connection() as connection:
        rows = connection.execute("SELECT memory FROM user_memories").fetchall()

        if any(normalize_memory(row["memory"]) == key for row in rows):
            return False

        connection.execute(
            "INSERT INTO user_memories (memory) VALUES (?)",
            (memory,),
        )
        return True


def get_memories():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, memory, created_at
            FROM user_memories
            ORDER BY id ASC
            """
        ).fetchall()

        return [dict(row) for row in rows]


def update_memory(memory_id: int, memory: str) -> bool:
    with get_connection() as connection:
        cursor = connection.execute(
            "UPDATE user_memories SET memory = ? WHERE id = ?",
            (memory.strip(), memory_id),
        )
        return cursor.rowcount > 0


def delete_memory(memory_id: int) -> bool:
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM user_memories WHERE id = ?",
            (memory_id,),
        )
        return cursor.rowcount > 0
