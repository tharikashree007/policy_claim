"""
Authentication endpoints.

POST /auth/register  — create new account
POST /auth/login     — get JWT
POST /auth/logout    — client-side (token discard; no server state needed)
GET  /auth/me        — return current user profile
"""
import uuid
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserResponse

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
    description="Creates a new account and returns a JWT access token.",
)
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == body.email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    user = User(
        id=str(uuid.uuid4()),
        email=body.email,
        hashed_password=hash_password(body.password),
        full_name=body.full_name,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id)
    logger.info("New user registered: %s", user.email)
    return TokenResponse(access_token=token, user_id=user.id, email=user.email)


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Login",
    description="Authenticate with email and password. Returns a JWT access token.",
)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user: User | None = db.query(User).filter(User.email == body.email).first()
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is disabled.",
        )
    token = create_access_token(user.id)
    logger.info("User logged in: %s", user.email)
    return TokenResponse(access_token=token, user_id=user.id, email=user.email)


@router.post(
    "/logout",
    summary="Logout",
    description="Instructs the client to discard its token. Stateless — no server action required.",
)
def logout(current_user: User = Depends(get_current_user)):
    # JWT is stateless; actual invalidation is handled client-side.
    # In a production system with refresh tokens, revoke them here.
    return {"success": True, "message": "Logged out successfully."}


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Current user profile",
    description="Returns profile information for the authenticated user.",
)
def me(current_user: User = Depends(get_current_user)):
    return UserResponse(
        user_id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        is_active=current_user.is_active,
    )
