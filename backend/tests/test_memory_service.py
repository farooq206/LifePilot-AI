import unittest

from app.services import memory_service as memories
from tests.helpers import DatabaseTestCase


class MemoryServiceTests(DatabaseTestCase):
    def test_save_and_list(self):
        self.assertTrue(memories.save_memory("  My name is Asha  "))
        items = memories.get_memories()
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["memory"], "My name is Asha")

    def test_exact_and_near_exact_duplicates_are_rejected(self):
        self.assertTrue(memories.save_memory("I study Computer Science."))
        self.assertFalse(memories.save_memory("i study computer science"))
        self.assertFalse(memories.save_memory("I   study  Computer Science!"))
        self.assertEqual(len(memories.get_memories()), 1)

    def test_different_memories_are_both_saved(self):
        memories.save_memory("I like tea")
        memories.save_memory("I like coffee")
        self.assertEqual(len(memories.get_memories()), 2)

    def test_update_and_delete(self):
        memories.save_memory("old")
        memory_id = memories.get_memories()[0]["id"]

        self.assertTrue(memories.update_memory(memory_id, "new"))
        self.assertEqual(memories.get_memories()[0]["memory"], "new")

        self.assertTrue(memories.delete_memory(memory_id))
        self.assertEqual(memories.get_memories(), [])

    def test_missing_ids_return_false(self):
        self.assertFalse(memories.update_memory(999, "x"))
        self.assertFalse(memories.delete_memory(999))

    def test_normalize(self):
        self.assertEqual(memories.normalize_memory("  Hello,  World! "), "hello world")


if __name__ == "__main__":
    unittest.main()
