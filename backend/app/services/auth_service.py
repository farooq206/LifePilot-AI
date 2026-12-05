
"""Database operations for user authentication."""

from database.database import get_connection


def create_user(email: str, password_hash: str, display_name: str = ""):
    """Create a new user account."""
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO users (email, password_hash, display_name)
            VALUES (?, ?, ?)
            """,
            (email.strip().lower(), password_hash, display_name.strip()),
        )

        user_id = cursor.lastrowid

        return {
            "id": user_id,
            "email": email.strip().lower(),
            "display_name": display_name.strip(),
        }


def get_user_by_email(email: str):
    """Find a user by email address."""
    with get_connection() as connection:
        user = connection.execute(
            """
            SELECT id, email, password_hash, display_name
            FROM users
            WHERE email = ?
            """,
            (email.strip().lower(),),
        ).fetchone()

        return dict(user) if user else None


def get_user_by_id(user_id: int):
    """Find a user by ID."""
    with get_connection() as connection:
        user = connection.execute(
            """
            SELECT id, email, display_name
            FROM users
            WHERE id = ?
            """,
            (user_id,),
        ).fetchone()

        return dict(user) if user else None
