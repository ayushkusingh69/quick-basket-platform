"""Authentication service: registration, login, and profile retrieval."""

from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import APIError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User, Vendor
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserOut


def register_user(db: Session, payload: RegisterRequest) -> TokenResponse:
    """Register a customer or pending vendor and return an initial access token."""
    normalized_email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise APIError(409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists.")

    user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        active=True,
    )
    db.add(user)
    db.flush()

    if payload.role == "vendor":
        vendor = Vendor(
            user_id=user.id,
            business_name=payload.business_name.strip(),  # validated non-empty by schema
            contact_phone=payload.contact_phone.strip() if payload.contact_phone else None,
            contact_email=normalized_email,
            status="pending",
        )
        db.add(vendor)

    db.commit()
    user_loaded = (
        db.query(User).options(joinedload(User.vendor)).filter(User.id == user.id).one()
    )
    token, expires_in = create_access_token(subject=str(user_loaded.id), role=user_loaded.role)
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserOut.model_validate(user_loaded),
    )


def authenticate_user(db: Session, payload: LoginRequest) -> TokenResponse:
    """Verify email/password credentials and return a signed JWT token."""
    normalized_email = payload.email.strip().lower()
    user = (
        db.query(User)
        .options(joinedload(User.vendor))
        .filter(User.email == normalized_email)
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise APIError(401, "INVALID_CREDENTIALS", "Invalid email or password.")
    if not user.active:
        raise APIError(403, "ACCOUNT_INACTIVE", "This user account has been deactivated.")

    token, expires_in = create_access_token(subject=str(user.id), role=user.role)
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserOut.model_validate(user),
    )


def get_user_profile(db: Session, user_id) -> UserOut:
    """Load the user profile including vendor approval status when applicable."""
    user = db.query(User).options(joinedload(User.vendor)).filter(User.id == user_id).one()
    return UserOut.model_validate(user)
