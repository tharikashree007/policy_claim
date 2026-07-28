"""
Pydantic schemas for auth endpoints.
"""
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr = Field(..., examples=["user@example.com"])
    password: str = Field(..., min_length=8, examples=["secretpassword"])
    full_name: str | None = Field(None, examples=["Jane Doe"])

    model_config = {"json_schema_extra": {
        "example": {"email": "user@example.com", "password": "secretpassword", "full_name": "Jane Doe"}
    }}


class LoginRequest(BaseModel):
    email: EmailStr = Field(..., examples=["user@example.com"])
    password: str = Field(..., examples=["secretpassword"])

    model_config = {"json_schema_extra": {
        "example": {"email": "user@example.com", "password": "secretpassword"}
    }}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    email: str


class UserResponse(BaseModel):
    user_id: str
    email: str
    full_name: str | None
    is_active: bool
