
"""Authenticated per-user workspace API."""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.core.dependencies import get_current_user
from app.services import workspace_service

router = APIRouter(prefix="/api/workspace", tags=["Workspace"])


class WorkspaceItemRequest(BaseModel):
    data: dict[str, Any]


class WorkspaceCollectionRequest(BaseModel):
    items: list[dict[str, Any]]


@router.get("/{item_type}")
def get_workspace_items(
    item_type: str,
    current_user=Depends(get_current_user),
):
    try:
        items = workspace_service.list_items(current_user["id"], item_type)
        return {"items": items}
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid workspace type.")


@router.post("/{item_type}", status_code=status.HTTP_201_CREATED)
def create_workspace_item(
    item_type: str,
    request: WorkspaceItemRequest,
    current_user=Depends(get_current_user),
):
    try:
        item = workspace_service.create_item(
            current_user["id"], item_type, request.data
        )
        return {"item": item}
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid workspace item.")


@router.put("/{item_type}/{item_id}")
def update_workspace_item(
    item_type: str,
    item_id: str,
    request: WorkspaceItemRequest,
    current_user=Depends(get_current_user),
):
    try:
        item = workspace_service.update_item(
            current_user["id"], item_type, item_id, request.data
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid workspace item.")

    if item is None:
        raise HTTPException(status_code=404, detail="Workspace item not found.")

    return {"item": item}


@router.put("/{item_type}")
def replace_workspace_items(
    item_type: str,
    request: WorkspaceCollectionRequest,
    current_user=Depends(get_current_user),
):
    try:
        items = workspace_service.replace_items(
            current_user["id"], item_type, request.items
        )
        return {"items": items}
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid workspace collection.")


@router.delete("/{item_type}")
def clear_workspace_items(
    item_type: str,
    current_user=Depends(get_current_user),
):
    try:
        deleted_count = workspace_service.delete_all_items(
            current_user["id"], item_type
        )
        return {"deleted_count": deleted_count}
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid workspace type.")


@router.delete("/{item_type}/{item_id}")
def delete_workspace_item(
    item_type: str,
    item_id: str,
    current_user=Depends(get_current_user),
):
    try:
        deleted = workspace_service.delete_item(
            current_user["id"], item_type, item_id
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid workspace type.")

    if not deleted:
        raise HTTPException(status_code=404, detail="Workspace item not found.")

    return {"deleted": True}
