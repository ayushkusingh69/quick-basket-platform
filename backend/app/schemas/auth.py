"""Authentication and user profile schemas."""

import uuid
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    role: Literal["customer", "vendor"] = "customer"
    business_name: Optional[str] = Field(default=None, min_length=2, max_length=180)
    contact_phone: Optional[str] = Field(default=None, max_length=30)

    @model_validator(mode="after")
    def validate_vendor_fields(self) -> "RegisterRequest":
        if self.role == "vendor" and (not self.business_name or not self.business_name.strip()):
            raise ValueError("business_name is required when registering as a vendor.")
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class VendorBriefOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    business_name: str
    status: str
    rejection_reason: Optional[str] = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    full_name: str
    role: str
    active: bool
    created_at: datetime
    vendor: Optional[VendorBriefOut] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut
