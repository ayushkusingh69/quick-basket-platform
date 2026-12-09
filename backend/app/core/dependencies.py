"""FastAPI dependencies for authentication, RBAC, and vendor approval enforcement."""

import uuid
from typing import Callable, Optional

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import APIError
from app.core.security import decode_access_token
from app.models.user import User, Vendor

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Validate Bearer JWT and return the active authenticated user."""
    if not credentials or credentials.scheme.lower() != "bearer":
        raise APIError(401, "UNAUTHORIZED", "Authentication credentials were not provided.")

    try:
        payload = decode_access_token(credentials.credentials)
        user_id = uuid.UUID(str(payload["sub"]))
    except (jwt.PyJWTError, ValueError, KeyError):
        raise APIError(401, "INVALID_TOKEN", "Invalid or expired authentication token.")

    user = db.get(User, user_id)
    if not user or not user.active:
        raise APIError(401, "UNAUTHORIZED", "User account is inactive or does not exist.")

    return user


def require_roles(*allowed_roles: str) -> Callable[[User], User]:
    """Return a dependency enforcing that the user has one of the allowed roles."""

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise APIError(
                403,
                "FORBIDDEN",
                "You do not have permission to access this resource.",
            )
        return current_user

    return _checker


def require_approved_vendor(
    current_user: User = Depends(require_roles("vendor")),
    db: Session = Depends(get_db),
) -> Vendor:
    """Enforce that the caller is an approved vendor."""
    vendor = db.query(Vendor).filter(Vendor.user_id == current_user.id).first()
    if not vendor:
        raise APIError(403, "FORBIDDEN", "Vendor profile not found.")
    if vendor.status != "approved":
        raise APIError(
            403,
            "VENDOR_NOT_APPROVED",
            f"Vendor account is '{vendor.status}' and cannot publish or fulfill orders.",
        )
    return vendor
