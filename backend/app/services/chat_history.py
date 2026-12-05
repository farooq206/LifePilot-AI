
"""User-specific conversation and message storage."""

from typing import Optional

from database.database import get_connection


def conversation_exists(conversation_id: int, user_id: int) -> bool:
    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT 1 FROM conversations
            WHERE id = ? AND user_id = ?
            """,
            (conversation_id, user_id),
        ).fetchone()

        return row is not None


def save_exchange(
    user_id: int,
    conversation_id: Optional[int],
    user_message: str,
    assistant_reply: str,
) -> int:
    """Save a chat exchange belonging to one authenticated user."""

    with get_connection() as connection:
        if conversation_id is None:
            cursor = connection.execute(
                """
                INSERT INTO conversations (title, user_id)
                VALUES (?, ?)
                """,
                (user_message[:50], user_id),
            )
            conversation_id = cursor.lastrowid

        else:
            owned = connection.execute(
                """
                SELECT 1 FROM conversations
                WHERE id = ? AND user_id = ?
                """,
                (conversation_id, user_id),
            ).fetchone()

            if owned is None:
                raise ValueError("Conversation not found.")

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


def get_conversations(user_id: int):
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, title, created_at
            FROM conversations
            WHERE user_id = ?
            ORDER BY id DESC
            """,
            (user_id,),
        ).fetchall()

        return [dict(row) for row in rows]


def get_messages(conversation_id: int, user_id: int):
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT messages.id, messages.role,
                   messages.content, messages.created_at
            FROM messages
            INNER JOIN conversations
                ON conversations.id = messages.conversation_id
            WHERE conversations.id = ?
              AND conversations.user_id = ?
            ORDER BY messages.id ASC
            """,
            (conversation_id, user_id),
        ).fetchall()

        return [dict(row) for row in rows]


def delete_conversation(conversation_id: int, user_id: int) -> bool:
    """Delete only a conversation owned by the authenticated user."""

    with get_connection() as connection:
        cursor = connection.execute(
            """
            DELETE FROM conversations
            WHERE id = ? AND user_id = ?
            """,
            (conversation_id, user_id),
        )

        return cursor.rowcount > 0
