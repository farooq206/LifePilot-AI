
"""
One-shot authenticated AI helpers used by LifePilot AI.
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.dependencies import get_current_user
from app.services.ai_service import generate_ai_response
from app.services.memory_service import get_memories
from app.services.prompts import (
    EMAIL_TONES,
    build_approval_summary_prompt,
    build_briefing_prompt,
    build_email_prompt,
    build_plan_prompt,
    build_schedule_prompt,
    parse_email_output,
)
from app.services.workspace_context import (
    WorkspaceSnapshot,
    build_workspace_context,
    parse_now,
)

router = APIRouter(prefix="/api/ai", tags=["AI Tools"])


class EmailRequest(BaseModel):
    recipient: str = ""
    subject: str = ""
    purpose: str
    tone: str = "Professional"


class PlanRequest(BaseModel):
    workspace: WorkspaceSnapshot
    focus: str = ""


class ScheduleRequest(BaseModel):
    workspace: WorkspaceSnapshot
    date: Optional[str] = None


class BriefingRequest(BaseModel):
    workspace: WorkspaceSnapshot


class ApprovalSummaryRequest(BaseModel):
    title: str
    description: str = ""
    status: str = "Pending"
    created_at: str = ""
    note: str = ""


@router.get("/tones")
def list_tones():
    return {"tones": EMAIL_TONES}


@router.post("/email")
def generate_email(
    request: EmailRequest,
    user: dict = Depends(get_current_user),
):
    purpose = request.purpose.strip()

    if not purpose:
        raise HTTPException(
            status_code=400,
            detail="Please describe what the email is about.",
        )

    if (
        len(purpose) > 2000
        or len(request.subject) > 200
        or len(request.recipient) > 200
    ):
        raise HTTPException(status_code=400, detail="Email details are too long.")

    prompt = build_email_prompt(
        request.recipient,
        request.subject,
        purpose,
        request.tone,
        get_memories(user["id"]),
    )
    subject, body = parse_email_output(generate_ai_response(prompt))

    if not body:
        raise HTTPException(
            status_code=502,
            detail="The AI did not return an email draft.",
        )

    return {"subject": subject, "body": body}


@router.post("/plan-tasks")
def plan_tasks(
    request: PlanRequest,
    user: dict = Depends(get_current_user),
):
    context = build_workspace_context(request.workspace)
    prompt = build_plan_prompt(
        context,
        request.focus[:300],
        get_memories(user["id"]),
    )
    return {"plan": generate_ai_response(prompt)}


@router.post("/schedule-day")
def schedule_day(
    request: ScheduleRequest,
    user: dict = Depends(get_current_user),
):
    now = parse_now(request.workspace)
    day = now

    if request.date:
        try:
            day = datetime.strptime(request.date, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail="Date must look like YYYY-MM-DD.",
            )

    label = day.strftime("%A, %d %B %Y")
    if day.date() == now.date():
        label += " (today)"

    context = build_workspace_context(request.workspace)
    prompt = build_schedule_prompt(
        context,
        label,
        get_memories(user["id"]),
    )
    return {
        "schedule": generate_ai_response(prompt),
        "date": day.strftime("%Y-%m-%d"),
    }


@router.post("/briefing")
def daily_briefing(
    request: BriefingRequest,
    user: dict = Depends(get_current_user),
):
    context = build_workspace_context(request.workspace)
    prompt = build_briefing_prompt(
        context,
        get_memories(user["id"]),
    )
    return {"briefing": generate_ai_response(prompt)}


@router.post("/summarize-approval")
def summarize_approval(
    request: ApprovalSummaryRequest,
    user: dict = Depends(get_current_user),
):
    if not request.title.strip():
        raise HTTPException(
            status_code=400,
            detail="Approval title is required.",
        )

    prompt = build_approval_summary_prompt(
        request.title[:200],
        request.description[:1000],
        request.status[:20],
        request.created_at[:40],
        request.note[:500],
    )
    return {"summary": generate_ai_response(prompt)}
