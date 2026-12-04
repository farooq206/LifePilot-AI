"""
Builds a plain-text summary of the user's workspace (tasks, calendar,
approvals, activity) so the AI can answer using real data.

For now the frontend sends a snapshot with each chat message, because that
data lives in the browser. In Phase 7, when it moves to the database, only
the source of the snapshot changes - build_workspace_context() stays the same.
"""

from datetime import datetime, timedelta, timezone
from typing import List, Optional

from pydantic import BaseModel, Field

PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2}

MAX_PENDING_TASKS = 25
MAX_COMPLETED_TASKS = 10
MAX_UPCOMING_EVENTS = 15
MAX_APPROVALS_LISTED = 15
MAX_DECIDED_APPROVALS = 5
MAX_RECENT_ACTIVITY = 10
UPCOMING_DAYS = 7


# Snapshot models. Lenient on purpose: bad or missing values must never
# break the chat, so everything has a default and text is clipped later.

class TaskItem(BaseModel):
    title: Optional[str] = ""
    priority: Optional[str] = "Medium"
    completed: bool = False
    dueDate: Optional[str] = ""  # "YYYY-MM-DD", optional


class EventItem(BaseModel):
    title: Optional[str] = ""
    date: Optional[str] = ""
    time: Optional[str] = ""
    description: Optional[str] = ""
    category: Optional[str] = ""


class ApprovalItem(BaseModel):
    title: Optional[str] = ""
    description: Optional[str] = ""
    status: Optional[str] = "Pending"


class ActivityItem(BaseModel):
    action: Optional[str] = ""
    category: Optional[str] = ""
    details: Optional[str] = ""
    timestamp: Optional[str] = ""


class WorkspaceSnapshot(BaseModel):
    now: Optional[str] = None  # user's local time, "YYYY-MM-DDTHH:MM"
    utc_offset_minutes: int = 0
    tasks: List[TaskItem] = Field(default_factory=list)
    events: List[EventItem] = Field(default_factory=list)
    approvals: List[ApprovalItem] = Field(default_factory=list)
    activity: List[ActivityItem] = Field(default_factory=list)


# Helpers

def _clip(text: Optional[str], limit: int = 120) -> str:
    text = " ".join((text or "").split())
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _parse_now(snapshot: WorkspaceSnapshot) -> datetime:
    if snapshot.now:
        try:
            return datetime.strptime(snapshot.now[:16], "%Y-%m-%dT%H:%M")
        except ValueError:
            pass
    return datetime.now()


def _event_datetime(event: EventItem) -> Optional[datetime]:
    try:
        return datetime.strptime(f"{event.date} {event.time}", "%Y-%m-%d %H:%M")
    except (ValueError, TypeError):
        return None


def _activity_local_time(item: ActivityItem, offset_minutes: int) -> Optional[datetime]:
    """Activity timestamps are UTC ISO strings; convert to the user's local time."""
    try:
        parsed = datetime.fromisoformat((item.timestamp or "").replace("Z", "+00:00"))
    except ValueError:
        return None

    if parsed.tzinfo is not None:
        parsed = parsed.astimezone(timezone.utc).replace(tzinfo=None)

    return parsed + timedelta(minutes=offset_minutes)


def _fmt_time(value: datetime) -> str:
    return value.strftime("%I:%M %p").lstrip("0")


def _fmt_day(value: datetime) -> str:
    return value.strftime("%a %d %b")


# Section builders

def _due_status(task: TaskItem, today) -> str:
    """Return "overdue", "today", "later" or "" for a task's due date."""
    try:
        due = datetime.strptime(task.dueDate or "", "%Y-%m-%d").date()
    except ValueError:
        return ""
    if due < today:
        return "overdue"
    return "today" if due == today else "later"


def _task_section(snapshot: WorkspaceSnapshot, now: datetime) -> List[str]:
    today = now.date()
    pending = [t for t in snapshot.tasks if not t.completed]
    completed = [t for t in snapshot.tasks if t.completed]
    total = len(snapshot.tasks)
    percent = round(len(completed) / total * 100) if total else 0

    overdue = sum(1 for t in pending if _due_status(t, today) == "overdue")
    due_today = sum(1 for t in pending if _due_status(t, today) == "today")

    lines = [
        "TASKS",
        f"{total} total | {len(pending)} pending | {len(completed)} completed | {percent}% complete",
        f"{overdue} overdue | {due_today} due today",
    ]

    if pending:
        pending.sort(
            key=lambda t: (
                _due_status(t, today) != "overdue",
                PRIORITY_ORDER.get((t.priority or "").lower(), 1),
            )
        )
        lines.append("Pending tasks (overdue first, then highest priority):")
        for task in pending[:MAX_PENDING_TASKS]:
            status = _due_status(task, today)
            due = ""
            if status == "overdue":
                due = f" (OVERDUE, was due {task.dueDate})"
            elif status in ("today", "later"):
                due = f" (due {'today' if status == 'today' else task.dueDate})"
            lines.append(f"- [{task.priority or 'Medium'}] {_clip(task.title)}{due}")
        if len(pending) > MAX_PENDING_TASKS:
            lines.append(f"- ...and {len(pending) - MAX_PENDING_TASKS} more pending tasks")
    else:
        lines.append("No pending tasks.")

    if completed:
        names = ", ".join(_clip(t.title, 60) for t in completed[-MAX_COMPLETED_TASKS:])
        lines.append(f"Completed tasks: {names}")

    return lines


def _calendar_section(snapshot: WorkspaceSnapshot, now: datetime) -> List[str]:
    scheduled = []
    for event in snapshot.events:
        when = _event_datetime(event)
        if when:
            scheduled.append((when, event))
    scheduled.sort(key=lambda pair: pair[0])

    today = now.date()
    horizon = now + timedelta(days=UPCOMING_DAYS)

    today_events = [(w, e) for w, e in scheduled if w.date() == today and w >= now]
    earlier_today = [(w, e) for w, e in scheduled if w.date() == today and w < now]
    soon = [(w, e) for w, e in scheduled if w.date() > today and w <= horizon]
    later = [(w, e) for w, e in scheduled if w > horizon]
    past = [(w, e) for w, e in scheduled if w.date() < today]

    def describe(when, event, with_day):
        label = f"{_fmt_day(when)}, " if with_day else ""
        text = f"- {label}{_fmt_time(when)} - {_clip(event.title)}"
        if event.category:
            text += f" [{_clip(event.category, 20)}]"
        if event.description:
            text += f" ({_clip(event.description, 80)})"
        return text

    lines = ["CALENDAR"]

    if today_events:
        lines.append("Still to come today:")
        lines += [describe(w, e, False) for w, e in today_events]
    else:
        lines.append("No more events today.")

    if earlier_today:
        lines.append("Already happened today:")
        lines += [describe(w, e, False) for w, e in earlier_today]

    if soon:
        lines.append(f"Coming up in the next {UPCOMING_DAYS} days:")
        lines += [describe(w, e, True) for w, e in soon[:MAX_UPCOMING_EVENTS]]
    else:
        lines.append(f"Nothing else scheduled in the next {UPCOMING_DAYS} days.")

    if later:
        lines.append(f"{len(later)} further event(s) scheduled later.")
    if past:
        lines.append(f"{len(past)} past event(s) on earlier days.")

    return lines


def _approval_section(snapshot: WorkspaceSnapshot) -> List[str]:
    def by_status(status):
        return [a for a in snapshot.approvals if (a.status or "").lower() == status]

    pending, approved, rejected = by_status("pending"), by_status("approved"), by_status("rejected")

    lines = [
        "APPROVALS",
        f"{len(pending)} pending | {len(approved)} approved | {len(rejected)} rejected",
    ]

    if pending:
        lines.append("Waiting for the user's decision:")
        for item in pending[:MAX_APPROVALS_LISTED]:
            text = f"- {_clip(item.title)}"
            if item.description:
                text += f" - {_clip(item.description, 80)}"
            lines.append(text)

    if approved:
        names = ", ".join(_clip(a.title, 60) for a in approved[-MAX_DECIDED_APPROVALS:])
        lines.append(f"Recently approved: {names}")
    if rejected:
        names = ", ".join(_clip(a.title, 60) for a in rejected[-MAX_DECIDED_APPROVALS:])
        lines.append(f"Recently rejected: {names}")

    return lines


def _activity_section(snapshot: WorkspaceSnapshot, now: datetime) -> List[str]:
    entries = []
    for item in snapshot.activity:
        local = _activity_local_time(item, snapshot.utc_offset_minutes)
        if local:
            entries.append((local, item))
    entries.sort(key=lambda pair: pair[0], reverse=True)

    today_entries = [(t, i) for t, i in entries if t.date() == now.date()]

    def count(action):
        return sum(1 for _, i in today_entries if (i.action or "").lower() == action)

    lines = [
        "TODAY'S PRODUCTIVITY",
        f"Tasks completed today: {count('task completed')} | "
        f"Tasks created today: {count('task created')} | "
        f"Total actions logged today: {len(today_entries)}",
    ]

    if entries:
        lines.append("Recent activity (newest first):")
        for when, item in entries[:MAX_RECENT_ACTIVITY]:
            text = f"- {_fmt_day(when)} {_fmt_time(when)}: {_clip(item.action, 60)}"
            if item.details:
                text += f" - {_clip(item.details, 80)}"
            lines.append(text)
    else:
        lines.append("No recent activity recorded.")

    return lines


# Public function

def build_workspace_context(snapshot: Optional[WorkspaceSnapshot]) -> str:
    """Return a readable workspace summary, or "" if no snapshot was sent."""
    if snapshot is None:
        return ""

    now = _parse_now(snapshot)

    header = f"CURRENT DATE AND TIME (user's local time): {now.strftime('%A, %d %B %Y, ')}{_fmt_time(now)}"

    sections = [
        [header],
        _task_section(snapshot, now),
        _calendar_section(snapshot, now),
        _approval_section(snapshot),
        _activity_section(snapshot, now),
    ]

    return "\n\n".join("\n".join(section) for section in sections)
parse_now = _parse_now
