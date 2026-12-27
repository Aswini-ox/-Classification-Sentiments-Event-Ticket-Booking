"""The seed command creates the admin account and demo events, and is safe to re-run."""

from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import func, select

from app.config import Settings
from app.models import Event, Role, User
from app.seed import seed

SETTINGS = Settings(admin_email="boss@example.com", admin_password="boss-pass-1", bcrypt_rounds=4)


async def test_seed_creates_an_admin_who_can_log_in(app: FastAPI, client: AsyncClient) -> None:
    async with app.state.session_factory() as session:
        await seed(session, SETTINGS)

    response = await client.post(
        "/api/auth/login", json={"email": "boss@example.com", "password": "boss-pass-1"}
    )

    assert response.status_code == 200
    assert response.json()["user"]["role"] == "admin"


async def test_seed_promotes_an_existing_account_with_the_admin_email(
    app: FastAPI, client: AsyncClient
) -> None:
    await client.post(
        "/api/auth/register",
        json={"name": "Boss", "email": "boss@example.com", "password": "boss-pass-1"},
    )

    async with app.state.session_factory() as session:
        await seed(session, SETTINGS)
        user = await session.scalar(select(User).where(User.email == "boss@example.com"))

    assert user is not None and user.role == Role.ADMIN


async def test_seed_adds_upcoming_demo_events_in_every_category(app: FastAPI) -> None:
    async with app.state.session_factory() as session:
        await seed(session, SETTINGS)
        categories = set(await session.scalars(select(Event.category)))

    assert categories == {"concert", "conference", "sports", "theatre"}


async def test_seed_is_idempotent(app: FastAPI) -> None:
    async with app.state.session_factory() as session:
        await seed(session, SETTINGS)
        events_after_first = await session.scalar(select(func.count(Event.id)))
        await seed(session, SETTINGS)
        events_after_second = await session.scalar(select(func.count(Event.id)))
        admins = await session.scalar(select(func.count(User.id)).where(User.role == Role.ADMIN))

    assert events_after_first == events_after_second
    assert admins == 1
