import unittest

from app.services.workspace_context import WorkspaceSnapshot, build_workspace_context

# Thursday 3 Dec 2026, 2:05 PM in India (UTC+5:30)
SNAPSHOT = {
    "now": "2026-12-03T14:05",
    "utc_offset_minutes": 330,
    "tasks": [
        {"title": "Update docs", "priority": "Low", "completed": True},
        {"title": "Prepare notes", "priority": "Medium", "completed": False},
        {"title": "Review project", "priority": "High", "completed": False},
        {"title": "Pay fee", "priority": "Low", "completed": False, "dueDate": "2026-12-01"},
        {"title": "Send report", "priority": "Medium", "completed": False, "dueDate": "2026-12-03"},
    ],
    "events": [
        {"title": "Standup", "date": "2026-12-03", "time": "09:30"},
        {"title": "Project review", "date": "2026-12-03", "time": "16:00",
         "description": "Room 4", "category": "Meeting"},
        {"title": "Viva rehearsal", "date": "2026-12-05", "time": "11:00"},
        {"title": "Final submission", "date": "2026-12-20", "time": "10:00"},
        {"title": "Old demo", "date": "2026-11-28", "time": "10:00"},
        {"title": "Broken", "date": "", "time": ""},
    ],
    "approvals": [
        {"title": "Send status email", "description": "Weekly", "status": "Pending"},
        {"title": "Share repo", "status": "Approved"},
        {"title": "Book lab", "status": "Rejected"},
    ],
    "activity": [
        {"action": "Task completed", "category": "Tasks", "details": "Fix bug",
         "timestamp": "2026-12-03T07:50:00.000Z"},
        {"action": "Task created", "category": "Tasks", "details": "Slides",
         "timestamp": "2026-12-03T07:40:00.000Z"},
        # 20:00 UTC on 2 Dec is 01:30 on 3 Dec in India, so it counts as "today"
        {"action": "Event created", "category": "Calendar", "details": "Viva",
         "timestamp": "2026-12-02T20:00:00.000Z"},
        {"action": "Task completed", "category": "Tasks", "details": "Old",
         "timestamp": "2026-12-01T10:00:00.000Z"},
    ],
}


def build(data=SNAPSHOT):
    return build_workspace_context(WorkspaceSnapshot(**data))


class WorkspaceContextTests(unittest.TestCase):
    def test_no_snapshot_gives_empty_string(self):
        self.assertEqual(build_workspace_context(None), "")

    def test_date_header(self):
        self.assertIn("Thursday, 03 December 2026, 2:05 PM", build())

    def test_task_counts_and_percentage(self):
        text = build()
        self.assertIn("5 total | 4 pending | 1 completed | 20% complete", text)
        self.assertIn("1 overdue | 1 due today", text)

    def test_overdue_listed_first_then_priority(self):
        text = build()
        lines = [l for l in text.splitlines() if l.startswith("- [")]
        self.assertIn("Pay fee", lines[0])
        self.assertIn("OVERDUE", lines[0])
        self.assertIn("Review project", lines[1])

    def test_due_today_label(self):
        self.assertIn("Send report (due today)", build())

    def test_calendar_sections(self):
        text = build()
        self.assertIn("Still to come today:\n- 4:00 PM - Project review [Meeting] (Room 4)", text)
        self.assertIn("Already happened today:\n- 9:30 AM - Standup", text)
        self.assertIn("Sat 05 Dec, 11:00 AM - Viva rehearsal", text)
        self.assertIn("1 further event(s) scheduled later.", text)
        self.assertIn("1 past event(s) on earlier days.", text)

    def test_approvals(self):
        text = build()
        self.assertIn("1 pending | 1 approved | 1 rejected", text)
        self.assertIn("- Send status email - Weekly", text)

    def test_productivity_uses_users_timezone(self):
        text = build()
        self.assertIn("Tasks completed today: 1 | Tasks created today: 1 | Total actions logged today: 3", text)
        self.assertIn("Thu 03 Dec 1:30 AM: Event created", text)

    def test_empty_workspace(self):
        text = build({"now": "2026-12-03T09:00"})
        self.assertIn("0 total | 0 pending", text)
        self.assertIn("No pending tasks.", text)
        self.assertIn("No more events today.", text)
        self.assertIn("No recent activity recorded.", text)

    def test_malformed_data_never_crashes(self):
        text = build({
            "now": "garbage",
            "tasks": [{}],
            "events": [{"date": "2026-13-45", "time": "99:99"}],
            "approvals": [{"status": None}],
            "activity": [{"timestamp": "nope"}],
        })
        self.assertIn("TASKS", text)

    def test_long_titles_are_clipped(self):
        text = build({"now": "2026-12-03T09:00",
                      "tasks": [{"title": "x" * 500, "priority": "High", "completed": False}]})
        self.assertNotIn("x" * 200, text)


if __name__ == "__main__":
    unittest.main()
