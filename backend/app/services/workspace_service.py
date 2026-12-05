
"""Secure per-user workspace storage."""

import json
from uuid import uuid4

from database.database import get_connection


WORKSPACE_TYPES = {
    "tasks",
    "events",
    "approvals",
    "drafts",
    "activity",
}


def validate_item_type(item_type: str) -> None:
    if item_type not in WORKSPACE_TYPES:
        raise ValueError("Invalid workspace item type.")


def list_items(user_id: int, item_type: str) -> list[dict]:
    """Return only records owned by the authenticated user."""
    validate_item_type(item_type)

    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, data
            FROM workspace_items
            WHERE user_id = ? AND item_type = ?
            ORDER BY created_at DESC, rowid DESC
            """,
            (user_id, item_type),
        ).fetchall()

    items = []

    for row in rows:
        item = json.loads(row["data"])
        item["id"] = row["id"]
        items.append(item)

    return items


def create_item(
    user_id: int,
    item_type: str,
    data: dict,
) -> dict:
    """Create a workspace record owned by the authenticated user."""
    validate_item_type(item_type)

    if not isinstance(data, dict):
        raise ValueError("Workspace data must be an object.")

    item_id = str(uuid4())
    item = {**data, "id": item_id}
    encoded = json.dumps(item, ensure_ascii=False)

    with get_connection() as connection:
        connection.execute(
            """
            INSERT INTO workspace_items (id, user_id, item_type, data)
            VALUES (?, ?, ?, ?)
            """,
            (item_id, user_id, item_type, encoded),
        )

    return item


def update_item(
    user_id: int,
    item_type: str,
    item_id: str,
    data: dict,
) -> dict | None:
    """Update a record only when it belongs to the authenticated user."""
    validate_item_type(item_type)

    if not isinstance(data, dict):
        raise ValueError("Workspace data must be an object.")

    item = {**data, "id": item_id}
    encoded = json.dumps(item, ensure_ascii=False)

    with get_connection() as connection:
        cursor = connection.execute(
            """
            UPDATE workspace_items
            SET data = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND user_id = ? AND item_type = ?
            """,
            (encoded, item_id, user_id, item_type),
        )

        if cursor.rowcount == 0:
            return None

    return item


def delete_item(
    user_id: int,
    item_type: str,
    item_id: str,
) -> bool:
    """Delete a record only when it belongs to the authenticated user."""
    validate_item_type(item_type)

    with get_connection() as connection:
        cursor = connection.execute(
            """
            DELETE FROM workspace_items
            WHERE id = ? AND user_id = ? AND item_type = ?
            """,
            (item_id, user_id, item_type),
        )

        return cursor.rowcount > 0



def replace_items(user_id: int, item_type: str, items: list[dict]) -> list[dict]:
    """Atomically save a user's full collection without touching other users."""
    validate_item_type(item_type)
    if not isinstance(items, list) or len(items) > 500:
        raise ValueError("Workspace collection is too large.")

    prepared = []
    seen = set()
    for data in items:
        if not isinstance(data, dict):
            raise ValueError("Workspace data must be an object.")
        raw_id = data.get("id")
        item_id = str(raw_id).strip() if raw_id is not None else str(uuid4())
        if not item_id or len(item_id) > 100 or item_id in seen:
            raise ValueError("Workspace item IDs must be unique.")
        seen.add(item_id)
        prepared.append((item_id, {**data, "id": item_id}))

    with get_connection() as connection:
        owned_rows = connection.execute(
            "SELECT id FROM workspace_items WHERE user_id = ? AND item_type = ?",
            (user_id, item_type),
        ).fetchall()
        owned_ids = {row["id"] for row in owned_rows}
        wanted_ids = {item_id for item_id, _ in prepared}
        for item_id in owned_ids - wanted_ids:
            connection.execute(
                "DELETE FROM workspace_items WHERE id = ? AND user_id = ? AND item_type = ?",
                (item_id, user_id, item_type),
            )

        result = []
        for item_id, item in prepared:
            encoded = json.dumps(item, ensure_ascii=False)
            collision = connection.execute(
                "SELECT user_id, item_type FROM workspace_items WHERE id = ?",
                (item_id,),
            ).fetchone()
            if collision and item_id not in owned_ids:
                item_id = str(uuid4())
                item["id"] = item_id
                encoded = json.dumps(item, ensure_ascii=False)
            if item_id in owned_ids:
                connection.execute(
                    "UPDATE workspace_items SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ? AND item_type = ?",
                    (encoded, item_id, user_id, item_type),
                )
            else:
                connection.execute(
                    "INSERT INTO workspace_items (id, user_id, item_type, data) VALUES (?, ?, ?, ?)",
                    (item_id, user_id, item_type, encoded),
                )
            result.append(item)
    return result

def delete_all_items(user_id: int, item_type: str) -> int:
    """Delete all records of one type for the authenticated user."""
    validate_item_type(item_type)

    with get_connection() as connection:
        cursor = connection.execute(
            """
            DELETE FROM workspace_items
            WHERE user_id = ? AND item_type = ?
            """,
            (user_id, item_type),
        )

        return cursor.rowcount
