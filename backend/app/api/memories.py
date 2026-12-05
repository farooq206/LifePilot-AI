
"""Authenticated long-term memory endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.dependencies import get_current_user
from app.services.memory_service import (
    delete_memory,
    get_memories,
    save_memory,
    update_memory,
)

router = APIRouter(prefix="/api/memories", tags=["Memory"])

MAX_MEMORY_LENGTH = 500


class MemoryRequest(BaseModel):
    memory: str


def _clean(request: MemoryRequest) -> str:
    memory = request.memory.strip()

    if not memory:
        raise HTTPException(status_code=400, detail="Memory cannot be empty.")

    if len(memory) > MAX_MEMORY_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Memory must be {MAX_MEMORY_LENGTH} characters or less.",
        )

    return memory


@router.get("")
def list_memories(user: dict = Depends(get_current_user)):
    return get_memories(user["id"])


@router.post("")
def create_memory(
    request: MemoryRequest,
    user: dict = Depends(get_current_user),
):
    if not save_memory(user["id"], _clean(request)):
        return {"message": "This memory is already saved.", "duplicate": True}

    return {"message": "Memory saved successfully.", "duplicate": False}


@router.put("/{memory_id}")
def edit_memory(
    memory_id: int,
    request: MemoryRequest,
    user: dict = Depends(get_current_user),
):
    if not update_memory(user["id"], memory_id, _clean(request)):
        raise HTTPException(status_code=404, detail="Memory not found.")

    return {"message": "Memory updated successfully."}


@router.delete("/{memory_id}")
def remove_memory(
    memory_id: int,
    user: dict = Depends(get_current_user),
):
    if not delete_memory(user["id"], memory_id):
        raise HTTPException(status_code=404, detail="Memory not found.")

    return {"message": "Memory deleted successfully."}
