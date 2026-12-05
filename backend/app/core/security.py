
"""Password hashing and JWT authentication utilities."""

from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash

from app.core.config import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    AUTH_SECRET_KEY,
)

ALGORITHM = "HS256"

password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Return an Argon2 password hash."""
    return password_hash.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    """Verify a password against its stored hash."""
    return password_hash.verify(password, hashed_password)


def create_access_token(user_id: int) -> str:
    """Create a signed access token for one user."""
    now = datetime.now(timezone.utc)

    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    }

    return jwt.encode(payload, AUTH_SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> int:
    """Validate a token and return its user ID."""
    payload = jwt.decode(
        token,
        AUTH_SECRET_KEY,
        algorithms=[ALGORITHM],
        options={"require": ["sub", "iat", "exp"]},
    )

    user_id = int(payload["sub"])

    if user_id <= 0:
        raise ValueError("Invalid user ID.")

    return user_id
