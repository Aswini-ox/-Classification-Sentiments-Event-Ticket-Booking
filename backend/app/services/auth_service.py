"""Registration and login rules."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.errors import AuthenticationError, ConflictError
from app.models import User
from app.schemas import LoginRequest, RegisterRequest, TokenOut, UserOut
from app.security import create_access_token, hash_password, verify_password


class AuthService:
    def __init__(self, session: AsyncSession, settings: Settings) -> None:
        self._session = session
        self._settings = settings

    async def register(self, data: RegisterRequest) -> User:
        email = data.email.lower()
        if await self._find_by_email(email):
            raise ConflictError("Email is already registered")
        user = User(
            name=data.name.strip(),
            email=email,
            password_hash=hash_password(data.password, self._settings.bcrypt_rounds),
        )
        self._session.add(user)
        await self._session.commit()
        return user

    async def login(self, data: LoginRequest) -> TokenOut:
        user = await self._find_by_email(data.email.lower())
        # Same message for unknown email and wrong password, so accounts can't be probed.
        if user is None or not verify_password(data.password, user.password_hash):
            raise AuthenticationError("Invalid email or password")
        token = create_access_token(
            str(user.id),
            self._settings.jwt_secret,
            self._settings.jwt_algorithm,
            self._settings.jwt_expires_minutes,
        )
        return TokenOut(access_token=token, user=UserOut.model_validate(user))

    async def _find_by_email(self, email: str) -> User | None:
        return await self._session.scalar(select(User).where(User.email == email))
