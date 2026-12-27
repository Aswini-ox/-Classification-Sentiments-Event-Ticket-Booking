"""Edge cases around tokens, time zones, start-up and racing cancellations."""

import asyncio
from datetime import UTC, datetime, timedelta
from pathlib import Path

import jwt
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import inspect

from app.config import get_settings
from app.main import create_app
from tests.conftest import Headers
from tests.factories import create_event


async def test_expired_token_is_rejected(client: AsyncClient, user_headers: Headers) -> None:
    settings = get_settings()
    expired = jwt.encode(
        {"sub": "1", "exp": datetime.now(UTC) - timedelta(minutes=1)},
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )

    response = await client.get("/api/events", headers={"Authorization": f"Bearer {expired}"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid or expired token"


async def test_token_signed_with_another_secret_is_rejected(client: AsyncClient) -> None:
    forged = jwt.encode({"sub": "1"}, "a-completely-different-secret-of-32+-bytes", algorithm="HS256")

    response = await client.get("/api/events", headers={"Authorization": f"Bearer {forged}"})

    assert response.status_code == 401


async def test_token_for_unknown_user_is_rejected(client: AsyncClient) -> None:
    settings = get_settings()
    token = jwt.encode({"sub": "4242"}, settings.jwt_secret, algorithm=settings.jwt_algorithm)

    response = await client.get("/api/events", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401


async def test_event_time_without_offset_is_treated_as_utc(
    client: AsyncClient, admin_headers: Headers
) -> None:
    naive = (datetime.now(UTC) + timedelta(days=3)).replace(tzinfo=None, microsecond=0)

    event = await create_event(client, admin_headers, starts_at=naive.isoformat())

    returned = datetime.fromisoformat(event["starts_at"])
    assert returned == naive.replace(tzinfo=UTC)


async def test_event_time_with_offset_is_stored_as_the_same_instant(
    client: AsyncClient, admin_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, starts_at="2030-06-01T19:30:00+05:30")

    response = await client.get(f"/api/events/{event['id']}", headers=admin_headers)

    stored = datetime.fromisoformat(response.json()["starts_at"])
    assert stored == datetime(2030, 6, 1, 14, 0, tzinfo=UTC)


async def test_startup_creates_the_database_tables(tmp_path: Path) -> None:
    application = create_app(f"sqlite+aiosqlite:///{tmp_path / 'fresh.db'}")

    async with application.router.lifespan_context(application):
        async with application.state.engine.connect() as connection:
            tables = await connection.run_sync(lambda sync: inspect(sync).get_table_names())

    assert {"users", "events", "bookings"} <= set(tables)


async def test_racing_cancellations_return_tickets_only_once(
    app: FastAPI, admin_headers: Headers, user_headers: Headers
) -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        event = await create_event(client, admin_headers, seats_available=10)
        booking = (
            await client.post(
                f"/api/events/{event['id']}/book", json={"tickets": 4}, headers=user_headers
            )
        ).json()

        responses = await asyncio.gather(
            *(
                client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
                for _ in range(5)
            )
        )

        assert sorted(r.status_code for r in responses) == [200, 400, 400, 400, 400]
        seats = (await client.get(f"/api/events/{event['id']}", headers=user_headers)).json()
        assert seats["seats_available"] == 10
