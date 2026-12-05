
import unittest

from app.services import memory_service as memories
from tests.helpers import DatabaseTestCase


class MemoryServiceTests(DatabaseTestCase):
    USER_ONE = 1
    USER_TWO = 2

    def test_save_and_list(self):
        self.assertTrue(
            memories.save_memory(self.USER_ONE, "  My name is Asha  ")
        )
        items = memories.get_memories(self.USER_ONE)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["memory"], "My name is Asha")

    def test_exact_and_near_exact_duplicates_are_rejected(self):
        self.assertTrue(
            memories.save_memory(self.USER_ONE, "I study Computer Science.")
        )
        self.assertFalse(
            memories.save_memory(self.USER_ONE, "i study computer science")
        )
        self.assertFalse(
            memories.save_memory(self.USER_ONE, "I   study  Computer Science!")
        )
        self.assertEqual(len(memories.get_memories(self.USER_ONE)), 1)

    def test_different_memories_are_both_saved(self):
        memories.save_memory(self.USER_ONE, "I like tea")
        memories.save_memory(self.USER_ONE, "I like coffee")
        self.assertEqual(len(memories.get_memories(self.USER_ONE)), 2)

    def test_update_and_delete(self):
        memories.save_memory(self.USER_ONE, "old")
        memory_id = memories.get_memories(self.USER_ONE)[0]["id"]

        self.assertTrue(
            memories.update_memory(self.USER_ONE, memory_id, "new")
        )
        self.assertEqual(
            memories.get_memories(self.USER_ONE)[0]["memory"], "new"
        )

        self.assertTrue(memories.delete_memory(self.USER_ONE, memory_id))
        self.assertEqual(memories.get_memories(self.USER_ONE), [])

    def test_missing_ids_return_false(self):
        self.assertFalse(
            memories.update_memory(self.USER_ONE, 999, "x")
        )
        self.assertFalse(memories.delete_memory(self.USER_ONE, 999))

    def test_normalize(self):
        self.assertEqual(
            memories.normalize_memory("  Hello,  World! "),
            "hello world",
        )

    def test_users_cannot_access_each_others_memories(self):
        self.assertTrue(
            memories.save_memory(self.USER_ONE, "Private information")
        )

        self.assertEqual(memories.get_memories(self.USER_TWO), [])

        memory_id = memories.get_memories(self.USER_ONE)[0]["id"]

        self.assertFalse(
            memories.update_memory(self.USER_TWO, memory_id, "Changed")
        )
        self.assertFalse(
            memories.delete_memory(self.USER_TWO, memory_id)
        )

        self.assertEqual(
            memories.get_memories(self.USER_ONE)[0]["memory"],
            "Private information",
        )


if __name__ == "__main__":
    unittest.main()
