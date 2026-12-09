"""Authentication endpoints: register, login, and current user profile."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.exceptions import APIError
from app.core.security import auth_rate_limiter
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserOut
from app.services.auth_service import authenticate_user, get_user_profile, register_user

router = APIRouter(prefix="/auth", tags=["auth"])


def _client_key(request: Request, suffix: str) -> str:
    host = request.client.host if request.client else "unknown"
    return f"{host}:{suffix}"


@router.post("/register", response_model=TokenResponse, status_code=201)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Public registration for customers and pending vendors (never admin)."""
    if not auth_rate_limiter.allow(_client_key(request, "register")):
        raise APIError(429, "RATE_LIMITED", "Too many registration attempts. Please try again later.")
    return register_user(db, payload)


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate credentials and issue a signed JWT."""
    if not auth_rate_limiter.allow(_client_key(request, "login")):
        raise APIError(429, "RATE_LIMITED", "Too many login attempts. Please try again later.")
    return authenticate_user(db, payload)


@router.get("/me", response_model=UserOut)
def me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    """Return the authenticated user's profile and vendor status if applicable."""
    return get_user_profile(db, current_user.id)
