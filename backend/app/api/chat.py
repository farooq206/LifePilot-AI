"""AI Assistant chat endpoint."""

from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.chat_history import conversation_exists, get_messages, save_exchange
from app.services.gemini_service import generate_ai_response
from app.services.memory_service import get_memories, save_memory
from app.services.prompts import build_chat_prompt
from app.services.workspace_context import WorkspaceSnapshot, build_workspace_context

router = APIRouter(prefix="/api", tags=["AI Assistant"])

MAX_MESSAGE_LENGTH = 4000


class ChatRequest(BaseModel):
    message: str
    conversation_id: Optional[int] = None
    workspace: Optional[WorkspaceSnapshot] = None


class ChatResponse(BaseModel):
    reply: str
    conversation_id: int


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    message = request.message.strip()

    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    if len(message) > MAX_MESSAGE_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Message must be {MAX_MESSAGE_LENGTH} characters or less.",
        )

    history = []

    if request.conversation_id is not None:
        if not conversation_exists(request.conversation_id):
            raise HTTPException(status_code=404, detail="Conversation not found.")

        history = get_messages(request.conversation_id)

    # Save information only when the user explicitly asks
    if message.lower().startswith("remember that "):
        memory_text = message[len("remember that "):].strip()

        if memory_text and len(memory_text) <= 500:
            save_memory(memory_text)

    prompt = build_chat_prompt(
        message=message,
        history=history,
        memories=get_memories(),
        workspace_context=build_workspace_context(request.workspace),
    )

    # May raise AIServiceError, which main.py turns into a clean JSON error.
    reply = generate_ai_response(prompt)

    conversation_id = save_exchange(request.conversation_id, message, reply)

    return ChatResponse(reply=reply, conversation_id=conversation_id)
