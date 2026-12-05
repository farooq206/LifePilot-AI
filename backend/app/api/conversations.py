
"""Authenticated chat history endpoints."""

from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import get_current_user
from app.services.chat_history import (
    delete_conversation,
    get_conversations,
    get_messages,
)

router = APIRouter(prefix="/api/conversations", tags=["Conversations"])


@router.get("")
def list_conversations(user: dict = Depends(get_current_user)):
    return get_conversations(user["id"])


@router.get("/{conversation_id}/messages")
def conversation_messages(
    conversation_id: int,
    user: dict = Depends(get_current_user),
):
    messages = get_messages(conversation_id, user["id"])

    if not messages:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    return messages


@router.delete("/{conversation_id}")
def remove_conversation(
    conversation_id: int,
    user: dict = Depends(get_current_user),
):
    if not delete_conversation(conversation_id, user["id"]):
        raise HTTPException(status_code=404, detail="Conversation not found.")

    return {"message": "Conversation deleted successfully."}
