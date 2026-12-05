
"""Registration, login, session, and logout endpoints."""

import secrets
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.core.config import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    APP_ENV,
)
from app.core.dependencies import (
    ACCESS_COOKIE,
    CSRF_COOKIE,
    get_current_user,
)
from app.core.security import (
    create_access_token,
    hash_password,
    verify_password,
)
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    UserResponse,
)
from app.services.auth_service import (
    create_user,
    get_user_by_email,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

COOKIE_SECURE = APP_ENV == "production"
COOKIE_MAX_AGE = ACCESS_TOKEN_EXPIRE_MINUTES * 60


def set_auth_cookies(response: Response, user_id: int):
    """Set the authentication and CSRF cookies."""

    token = create_access_token(user_id)
    csrf_token = secrets.token_urlsafe(32)

    response.set_cookie(
        key=ACCESS_COOKIE,
        value=token,
        max_age=COOKIE_MAX_AGE,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )

    response.set_cookie(
        key=CSRF_COOKIE,
        value=csrf_token,
        max_age=COOKIE_MAX_AGE,
        httponly=False,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


def clear_auth_cookies(response: Response):
    """Clear authentication and CSRF cookies."""

    response.delete_cookie(
        key=ACCESS_COOKIE,
        path="/",
        secure=COOKIE_SECURE,
        httponly=True,
        samesite="lax",
    )

    response.delete_cookie(
        key=CSRF_COOKIE,
        path="/",
        secure=COOKIE_SECURE,
        httponly=False,
        samesite="lax",
    )


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(request: RegisterRequest, response: Response):
    email = str(request.email).strip().lower()

    if get_user_by_email(email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    hashed_password = hash_password(request.password)

    try:
        user = create_user(email, hashed_password, request.display_name)
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    set_auth_cookies(response, user["id"])

    return AuthResponse(user=UserResponse(**user))


@router.post("/login", response_model=AuthResponse)
def login(request: LoginRequest, response: Response):
    email = str(request.email).strip().lower()
    user = get_user_by_email(email)

    if not user or not verify_password(
        request.password, user["password_hash"]
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    set_auth_cookies(response, user["id"])

    return AuthResponse(user=UserResponse(**user))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: dict = Depends(get_current_user)):
    """Return the currently authenticated user."""

    return UserResponse(**current_user)


@router.post("/logout")
def logout(
    response: Response,
    current_user: dict = Depends(get_current_user),
):
    """Log out the current user by clearing authentication cookies."""

    clear_auth_cookies(response)

    return {"message": "Logged out successfully."}
