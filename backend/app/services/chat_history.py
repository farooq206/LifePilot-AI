"""Conversation and message storage for the AI Assistant."""

from typing import Optional

from database.database import get_connection


def conversation_exists(conversation_id: int) -> bool:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT 1 FROM conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()
        return row is not None


def save_exchange(
    conversation_id: Optional[int],
    user_message: str,
    assistant_reply: str,
) -> int:
    """
    Save one question + answer in a single transaction and return the
    conversation id. A new conversation is created only when the AI has
    actually answered, so failed requests never leave empty chats behind.
    """
    with get_connection() as connection:
        if conversation_id is None:
            cursor = connection.execute(
                "INSERT INTO conversations (title) VALUES (?)",
                (user_message[:50],),
            )
            conversation_id = cursor.lastrowid

        connection.executemany(
            """
            INSERT INTO messages (conversation_id, role, content)
            VALUES (?, ?, ?)
            """,
            [
                (conversation_id, "user", user_message),
                (conversation_id, "assistant", assistant_reply),
            ],
        )

        return conversation_id


def get_conversations():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, title, created_at
            FROM conversations
            ORDER BY id DESC
            """
        ).fetchall()

        return [dict(row) for row in rows]


def get_messages(conversation_id: int):
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, role, content, created_at
            FROM messages
            WHERE conversation_id = ?
            ORDER BY id ASC
            """,
            (conversation_id,),
        ).fetchall()

        return [dict(row) for row in rows]


def delete_conversation(conversation_id: int) -> bool:
    """Delete a conversation; its messages are removed by ON DELETE CASCADE."""
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM conversations WHERE id = ?",
            (conversation_id,),
        )
        return cursor.rowcount > 0
