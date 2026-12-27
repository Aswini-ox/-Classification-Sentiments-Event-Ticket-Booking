"""Shared FastAPI dependencies: database session and the authenticated user."""

from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_session
from app.errors import AuthenticationError, PermissionDeniedError
from app.models import Role, User
from app.security import decode_access_token

SessionDep = Annotated[AsyncSession, Depends(get_session)]

# auto_error=False so a missing header becomes our own 401, not FastAPI's default.
_bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    session: SessionDep,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> User:
    if credentials is None:
        raise AuthenticationError("Not authenticated")
    settings = get_settings()
    subject = decode_access_token(credentials.credentials, settings.jwt_secret, settings.jwt_algorithm)
    user = await session.get(User, int(subject)) if subject and subject.isdigit() else None
    if user is None:
        raise AuthenticationError("Invalid or expired token")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


async def require_admin(user: CurrentUser) -> User:
    if user.role != Role.ADMIN:
        raise PermissionDeniedError("Admin access required")
    return user


AdminUser = Annotated[User, Depends(require_admin)]
