"""
Clean up LifePilot AI's database (Phase 8).

Run from the backend folder:

    python -m scripts.cleanup_db                  # preview only, changes nothing
    python -m scripts.cleanup_db --apply          # clean + automatic backup
    python -m scripts.cleanup_db --apply --dedupe-chats --similarity 0.6

What it removes:
  * exact duplicate memories (same text ignoring case and punctuation)
  * empty conversations (no messages)
  * conversations created by the old Email Assistant (it used the chat API)
Optional:
  * --dedupe-chats   keep only the newest chat among chats with the same title
  * --similarity N   also remove near-duplicate memories (0-1, e.g. 0.6),
                     keeping the longest / most informative one
"""

import argparse
import difflib
import shutil
import sqlite3
from datetime import datetime
from pathlib import Path

from app.services.memory_service import normalize_memory
from database import database as db

EMAIL_PROMPT_START = "write a clear, professional email"


def exact_duplicate_memories(memories):
    """Return (ids_to_delete, groups) for memories that normalise identically."""
    seen = {}
    delete = []

    for row in memories:  # rows are ordered by id, so the oldest is kept
        key = normalize_memory(row["memory"])
        if key in seen:
            delete.append(row["id"])
        else:
            seen[key] = row["id"]

    return delete


def similar_memories(memories, threshold, already_deleted):
    """Return (ids_to_delete, pairs) for near-duplicate memories."""
    kept = [m for m in memories if m["id"] not in already_deleted]
    delete, pairs = set(), []

    for i, first in enumerate(kept):
        if first["id"] in delete:
            continue
        for second in kept[i + 1:]:
            if second["id"] in delete:
                continue
            ratio = difflib.SequenceMatcher(
                None,
                normalize_memory(first["memory"]),
                normalize_memory(second["memory"]),
            ).ratio()
            if ratio >= threshold:
                # keep the longer text: it usually has more detail
                loser = second if len(first["memory"]) >= len(second["memory"]) else first
                delete.add(loser["id"])
                pairs.append((first, second, ratio))

    return sorted(delete), pairs


def conversations_to_remove(connection, dedupe_chats):
    rows = connection.execute(
        """
        SELECT c.id, c.title,
               (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS n
        FROM conversations c WHERE c.user_id IS NULL ORDER BY c.id
        """
    ).fetchall()

    empty = [r["id"] for r in rows if r["n"] == 0]
    email = [
        r["id"] for r in rows
        if r["n"] > 0 and r["title"].strip().casefold().startswith(EMAIL_PROMPT_START[:40])
    ]

    repeated = []
    if dedupe_chats:
        newest = {}
        for r in rows:
            newest[" ".join(r["title"].casefold().split())] = r["id"]
        keep = set(newest.values())
        repeated = [r["id"] for r in rows if r["id"] not in keep]

    return empty, email, repeated


def run(apply, dedupe_chats, similarity):
    path = Path(db.DATABASE_PATH)
    if not path.exists():
        print(f"No database found at {path}. Nothing to clean.")
        return

    with db.get_connection() as connection:
        memories = [dict(r) for r in connection.execute(
            "SELECT id, memory FROM user_memories WHERE user_id IS NULL ORDER BY id")]
        empty, email, repeated = conversations_to_remove(connection, dedupe_chats)

    exact = exact_duplicate_memories(memories)
    similar, pairs = ([], [])
    if similarity:
        similar, pairs = similar_memories(memories, similarity, set(exact))

    print(f"Database: {path}\n")
    print(f"Duplicate memories (exact)  : {len(exact)}  {exact or ''}")
    print(f"Near-duplicate memories     : {len(similar)}  {similar or ''}")
    for first, second, ratio in pairs:
        print(f"    {ratio:.0%} similar: #{first['id']} '{first['memory'][:60]}'"
              f"  <->  #{second['id']} '{second['memory'][:60]}'")
    if not similarity:
        print("    (add --similarity 0.6 to also detect near-duplicates)")
    print(f"Empty conversations         : {len(empty)}  {empty or ''}")
    print(f"Old email-generator chats   : {len(email)}  {email or ''}")
    print(f"Repeated chats (same title) : {len(repeated)}  "
          f"{repeated if dedupe_chats else '(add --dedupe-chats to include)'}")

    chats = sorted(set(empty + email + repeated))
    memory_ids = sorted(set(exact + similar))

    if not chats and not memory_ids:
        print("\nNothing to clean. The database is already tidy.")
        return

    if not apply:
        print("\nPreview only. Re-run with --apply to make these changes.")
        return

    backup_dir = path.parent / "backups"
    backup_dir.mkdir(exist_ok=True)
    backup = backup_dir / f"lifepilot-{datetime.now():%Y%m%d-%H%M%S}.db"
    shutil.copy2(path, backup)
    print(f"\nBackup saved to {backup}")

    with db.get_connection() as connection:
        connection.executemany(
            "DELETE FROM user_memories WHERE id = ? AND user_id IS NULL",
            [(i,) for i in memory_ids],
        )
        connection.executemany(
            "DELETE FROM conversations WHERE id = ? AND user_id IS NULL",
            [(i,) for i in chats],
        )  # messages cascade

    vacuum = sqlite3.connect(path)
    vacuum.execute("VACUUM")
    vacuum.close()

    print(f"Removed {len(memory_ids)} memories and {len(chats)} conversations.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Clean the LifePilot AI database.")
    parser.add_argument("--apply", action="store_true", help="actually delete (default is preview)")
    parser.add_argument("--dedupe-chats", action="store_true", help="keep only the newest chat per title")
    parser.add_argument("--similarity", type=float, default=0.0, help="near-duplicate memory threshold, e.g. 0.6")
    parser.add_argument("--db", help="path to a different database file")
    args = parser.parse_args()

    if args.db:
        db.DATABASE_PATH = Path(args.db)

    run(args.apply, args.dedupe_chats, args.similarity)
