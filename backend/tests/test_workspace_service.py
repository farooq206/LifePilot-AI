
from app.services import workspace_service
from tests.helpers import DatabaseTestCase


class WorkspaceServiceTests(DatabaseTestCase):

    def test_create_and_list_items(self):
        item = workspace_service.create_item(
            1, "tasks", {"title": "Finish project"}
        )

        items = workspace_service.list_items(1, "tasks")

        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["id"], item["id"])
        self.assertEqual(items[0]["title"], "Finish project")

    def test_users_cannot_see_each_others_items(self):
        workspace_service.create_item(
            1, "tasks", {"title": "User one task"}
        )
        workspace_service.create_item(
            2, "tasks", {"title": "User two task"}
        )

        user_one_items = workspace_service.list_items(1, "tasks")
        user_two_items = workspace_service.list_items(2, "tasks")

        self.assertEqual(len(user_one_items), 1)
        self.assertEqual(len(user_two_items), 1)
        self.assertEqual(user_one_items[0]["title"], "User one task")
        self.assertEqual(user_two_items[0]["title"], "User two task")

    def test_update_item(self):
        item = workspace_service.create_item(
            1, "tasks", {"title": "Old title"}
        )

        updated = workspace_service.update_item(
            1, "tasks", item["id"], {"title": "New title"}
        )

        self.assertEqual(updated["title"], "New title")

    def test_user_cannot_update_another_users_item(self):
        item = workspace_service.create_item(
            1, "tasks", {"title": "Private task"}
        )

        result = workspace_service.update_item(
            2, "tasks", item["id"], {"title": "Changed"}
        )

        self.assertIsNone(result)

    def test_user_cannot_delete_another_users_item(self):
        item = workspace_service.create_item(
            1, "tasks", {"title": "Private task"}
        )

        result = workspace_service.delete_item(
            2, "tasks", item["id"]
        )

        self.assertFalse(result)
        self.assertEqual(
            len(workspace_service.list_items(1, "tasks")), 1
        )

    def test_replace_items_only_changes_the_current_users_collection(self):
        one = workspace_service.create_item(1, "tasks", {"id": "task-one", "title": "Old"})
        workspace_service.create_item(2, "tasks", {"id": "task-two", "title": "Private"})

        saved = workspace_service.replace_items(
            1,
            "tasks",
            [{"id": one["id"], "title": "Updated"}, {"id": "task-three", "title": "New"}],
        )

        self.assertEqual([item["title"] for item in saved], ["Updated", "New"])
        self.assertEqual({item["title"] for item in workspace_service.list_items(1, "tasks")}, {"Updated", "New"})
        self.assertEqual([item["title"] for item in workspace_service.list_items(2, "tasks")], ["Private"])

    def test_replace_items_rejects_duplicate_ids_without_losing_existing_items(self):
        workspace_service.create_item(1, "tasks", {"title": "Keep me"})

        with self.assertRaises(ValueError):
            workspace_service.replace_items(
                1, "tasks", [{"id": "duplicate"}, {"id": "duplicate"}]
            )

        self.assertEqual(workspace_service.list_items(1, "tasks")[0]["title"], "Keep me")

    def test_delete_all_items(self):
        workspace_service.create_item(
            1, "tasks", {"title": "Task one"}
        )
        workspace_service.create_item(
            1, "tasks", {"title": "Task two"}
        )

        deleted = workspace_service.delete_all_items(1, "tasks")

        self.assertEqual(deleted, 2)
        self.assertEqual(workspace_service.list_items(1, "tasks"), [])

    def test_invalid_item_type(self):
        with self.assertRaises(ValueError):
            workspace_service.list_items(1, "invalid")
