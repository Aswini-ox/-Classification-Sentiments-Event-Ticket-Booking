"""Builders for request payloads used across tests."""

from datetime import UTC, datetime, timedelta
from typing import Any


def iso_in(days: float) -> str:
    """ISO-8601 UTC timestamp `days` from now (negative for the past)."""
    return (datetime.now(UTC) + timedelta(days=days)).isoformat()


def event_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "code": "ROCK-2027",
        "name": "Rock Night",
        "venue": "Arena Hall",
        "category": "concert",
        "starts_at": iso_in(30),
        "price": 49.99,
        "seats_available": 100,
        "description": "An evening of loud guitars.",
    }
    payload.update(overrides)
    return payload


async def create_event(client, headers, **overrides: Any) -> dict[str, Any]:  # type: ignore[no-untyped-def]
    """Create an event through the API as an admin and return its JSON."""
    response = await client.post("/api/events", json=event_payload(**overrides), headers=headers)
    assert response.status_code == 201, response.text
    return response.json()
