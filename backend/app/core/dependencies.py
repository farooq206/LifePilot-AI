
"""Dependencies for protected API endpoints."""

import secrets

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import CORS_ORIGINS
from app.core.security import decode_access_token
from app.services.auth_service import get_user_by_id

bearer_scheme = HTTPBearer(auto_error=False)

ACCESS_COOKIE = "lifepilot_access"
CSRF_COOKIE = "lifepilot_csrf"
CSRF_HEADER = "X-CSRF-Token"


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
):
    """Return the authenticated user from a valid token."""

    # Preserve Bearer authentication for API clients and existing tests.
    if credentials is not None:
        token = credentials.credentials
        cookie_auth = False
    else:
        token = request.cookies.get(ACCESS_COOKIE)
        cookie_auth = True

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Cookie-authenticated state-changing requests require CSRF validation.
    if cookie_auth and request.method not in {"GET", "HEAD", "OPTIONS"}:
        csrf_cookie = request.cookies.get(CSRF_COOKIE)
        csrf_header = request.headers.get(CSRF_HEADER)
        origin = request.headers.get("origin")

        if (
            not csrf_cookie
            or not csrf_header
            or not secrets.compare_digest(csrf_cookie, csrf_header)
            or not origin
            or origin.rstrip("/") not in {
                item.rstrip("/") for item in CORS_ORIGINS
            }
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF validation failed.",
            )

    try:
        user_id = decode_access_token(token)
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = get_user_by_id(user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
        )

    return user
