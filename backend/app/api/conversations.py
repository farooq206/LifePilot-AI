"""Chat history endpoints."""

from fastapi import APIRouter, HTTPException

from app.services.chat_history import (
    delete_conversation,
    get_conversations,
    get_messages,
)

router = APIRouter(prefix="/api/conversations", tags=["Conversations"])


@router.get("")
def list_conversations():
    return get_conversations()


@router.get("/{conversation_id}/messages")
def conversation_messages(conversation_id: int):
    messages = get_messages(conversation_id)

    if not messages:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    return messages


@router.delete("/{conversation_id}")
def remove_conversation(conversation_id: int):
    if not delete_conversation(conversation_id):
        raise HTTPException(status_code=404, detail="Conversation not found.")

    return {"message": "Conversation deleted successfully."}
