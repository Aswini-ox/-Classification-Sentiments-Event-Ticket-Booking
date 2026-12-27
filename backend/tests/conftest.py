"""Shared fixtures: every test gets its own app backed by a fresh SQLite file."""

import os
from collections.abc import AsyncIterator
from pathlib import Path

# Must be set before the app reads its settings: cheap hashing keeps the suite fast.
os.environ.setdefault("BCRYPT_ROUNDS", "4")

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event

from app.database import create_tables
from app.main import create_app


@pytest.fixture
async def app(tmp_path: Path) -> AsyncIterator[FastAPI]:
    application = create_app(f"sqlite+aiosqlite:///{tmp_path / 'test.db'}")
    # Test databases are throwaway: skip the fsync on every commit, which is slow on Windows.
    event.listen(application.state.engine.sync_engine, "connect", _skip_disk_sync)
    await create_tables(application.state.engine)
    yield application
    await application.state.engine.dispose()


def _skip_disk_sync(dbapi_connection: object, _: object) -> None:
    cursor = dbapi_connection.cursor()  # type: ignore[attr-defined]
    cursor.execute("PRAGMA synchronous=OFF")
    cursor.execute("PRAGMA journal_mode=MEMORY")
    cursor.close()


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as http:
        yield http


# ---------------------------------------------------------------------------
# Helpers for authenticated requests
# ---------------------------------------------------------------------------

Headers = dict[str, str]


async def register_and_login(
    client: AsyncClient, email: str = "user@example.com", password: str = "secret123"
) -> Headers:
    await client.post(
        "/api/auth/register", json={"name": email.split("@")[0], "email": email, "password": password}
    )
    response = await client.post("/api/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


async def promote_to_admin(app: FastAPI, email: str) -> None:
    """Admins are never created through the API, so tests promote one directly."""
    from sqlalchemy import update

    from app.models import Role, User

    async with app.state.session_factory() as session:
        await session.execute(update(User).where(User.email == email).values(role=Role.ADMIN))
        await session.commit()


@pytest.fixture
async def user_headers(client: AsyncClient) -> Headers:
    return await register_and_login(client, "user@example.com")


@pytest.fixture
async def admin_headers(app: FastAPI, client: AsyncClient) -> Headers:
    await client.post(
        "/api/auth/register",
        json={"name": "Admin", "email": "admin@example.com", "password": "admin123"},
    )
    await promote_to_admin(app, "admin@example.com")
    return await register_and_login(client, "admin@example.com", "admin123")
