"""POST /api/auth/register and POST /api/auth/login."""

from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.config import get_settings
from app.dependencies import SessionDep
from app.schemas import LoginRequest, RegisterRequest, TokenOut, UserOut
from app.services.auth_service import AuthService

router = APIRouter(prefix="/api/auth", tags=["auth"])


def get_auth_service(session: SessionDep) -> AuthService:
    return AuthService(session, get_settings())


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def register(data: RegisterRequest, service: AuthServiceDep) -> UserOut:
    return UserOut.model_validate(await service.register(data))


@router.post("/login", response_model=TokenOut)
async def login(data: LoginRequest, service: AuthServiceDep) -> TokenOut:
    return await service.login(data)
