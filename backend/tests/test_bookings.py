"""Booking tickets, adding seats, listing my bookings and cancelling."""

import asyncio

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from tests.conftest import Headers, register_and_login
from tests.factories import create_event, iso_in


async def seats_left(client: AsyncClient, headers: Headers, event_id: int) -> int:
    response = await client.get(f"/api/events/{event_id}", headers=headers)
    return response.json()["seats_available"]


async def book(client: AsyncClient, headers: Headers, event_id: int, tickets: object):  # type: ignore[no-untyped-def]
    return await client.post(
        f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers
    )


# --- POST /api/events/:id/book ------------------------------------------------


async def test_booking_records_details_and_reduces_seats(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, price=25.5, seats_available=10)

    response = await book(client, user_headers, event["id"], 3)

    assert response.status_code == 201
    booking = response.json()
    assert booking["event_id"] == event["id"]
    assert booking["tickets"] == 3
    assert booking["total_price"] == 76.5
    assert booking["status"] == "confirmed"
    assert booking["booked_at"]
    assert booking["event"]["name"] == event["name"]
    assert await seats_left(client, user_headers, event["id"]) == 7


async def test_booking_every_remaining_seat_is_allowed(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, seats_available=4)

    response = await book(client, user_headers, event["id"], 4)

    assert response.status_code == 201
    assert await seats_left(client, user_headers, event["id"]) == 0


@pytest.mark.parametrize("tickets", [0, -2, 2.5, "two", "2", None, True])
async def test_booking_rejects_tickets_that_are_not_a_whole_number_of_at_least_one(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers, tickets: object
) -> None:
    event = await create_event(client, admin_headers, seats_available=10)

    response = await book(client, user_headers, event["id"], tickets)

    assert response.status_code == 422
    assert "tickets" in response.json()["detail"]
    assert await seats_left(client, user_headers, event["id"]) == 10


async def test_booking_rejects_more_tickets_than_seats_available(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, seats_available=5)

    response = await book(client, user_headers, event["id"], 6)

    assert response.status_code == 400
    assert response.json()["detail"] == "Only 5 seats available"
    assert await seats_left(client, user_headers, event["id"]) == 5


async def test_booking_a_sold_out_event_is_rejected(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, seats_available=0)

    response = await book(client, user_headers, event["id"], 1)

    assert response.status_code == 400
    assert response.json()["detail"] == "Event is sold out"


async def test_booking_a_past_event_is_rejected(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, starts_at=iso_in(-1), seats_available=10)

    response = await book(client, user_headers, event["id"], 1)

    assert response.status_code == 400
    assert response.json()["detail"] == "Event has already started"
    assert await seats_left(client, admin_headers, event["id"]) == 10


async def test_booking_a_missing_event_returns_404(client: AsyncClient, user_headers: Headers) -> None:
    response = await book(client, user_headers, 999, 1)

    assert response.status_code == 404


async def test_booking_requires_authentication(client: AsyncClient, admin_headers: Headers) -> None:
    event = await create_event(client, admin_headers)

    response = await client.post(f"/api/events/{event['id']}/book", json={"tickets": 1})

    assert response.status_code == 401


async def test_total_price_keeps_the_price_at_booking_time(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, price=40)
    await book(client, user_headers, event["id"], 2)

    await client.put(f"/api/events/{event['id']}", json={"price": 99}, headers=admin_headers)

    bookings = (await client.get("/api/bookings/me", headers=user_headers)).json()
    assert bookings[0]["total_price"] == 80


async def test_concurrent_bookings_never_oversell(app: FastAPI, admin_headers: Headers) -> None:
    from httpx import ASGITransport

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        event = await create_event(client, admin_headers, seats_available=10)
        headers = await register_and_login(client, "racer@example.com")

        responses = await asyncio.gather(*(book(client, headers, event["id"], 3) for _ in range(6)))

        assert sorted(r.status_code for r in responses) == [201, 201, 201, 400, 400, 400]
        assert await seats_left(client, headers, event["id"]) == 1


# --- POST /api/events/:id/add-seats ------------------------------------------


async def test_admin_adds_seats(client: AsyncClient, admin_headers: Headers) -> None:
    event = await create_event(client, admin_headers, seats_available=10)

    response = await client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": 50}, headers=admin_headers
    )

    assert response.status_code == 200
    assert response.json()["seats_available"] == 60


@pytest.mark.parametrize("seats", [0, -5, 1.5, "ten"])
async def test_add_seats_rejects_invalid_amounts(
    client: AsyncClient, admin_headers: Headers, seats: object
) -> None:
    event = await create_event(client, admin_headers, seats_available=10)

    response = await client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": seats}, headers=admin_headers
    )

    assert response.status_code == 422
    assert await seats_left(client, admin_headers, event["id"]) == 10


async def test_regular_user_cannot_add_seats(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers)

    response = await client.post(
        f"/api/events/{event['id']}/add-seats", json={"seats": 5}, headers=user_headers
    )

    assert response.status_code == 403


async def test_add_seats_to_missing_event_returns_404(client: AsyncClient, admin_headers: Headers) -> None:
    response = await client.post("/api/events/999/add-seats", json={"seats": 5}, headers=admin_headers)

    assert response.status_code == 404


# --- GET /api/bookings/me ------------------------------------------------------


async def test_my_bookings_lists_only_my_bookings_newest_first(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    first = await create_event(client, admin_headers, code="FIRST")
    second = await create_event(client, admin_headers, code="SECOND")
    other_headers = await register_and_login(client, "other@example.com")
    await book(client, user_headers, first["id"], 1)
    await book(client, other_headers, first["id"], 2)
    await book(client, user_headers, second["id"], 2)

    response = await client.get("/api/bookings/me", headers=user_headers)

    assert response.status_code == 200
    assert [b["event"]["code"] for b in response.json()] == ["SECOND", "FIRST"]


async def test_my_bookings_requires_authentication(client: AsyncClient) -> None:
    response = await client.get("/api/bookings/me")

    assert response.status_code == 401


async def test_deleting_an_event_removes_its_bookings(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers)
    await book(client, user_headers, event["id"], 1)

    await client.delete(f"/api/events/{event['id']}", headers=admin_headers)

    assert (await client.get("/api/bookings/me", headers=user_headers)).json() == []


# --- POST /api/bookings/:id/cancel ---------------------------------------------


async def test_cancelling_marks_booking_cancelled_and_returns_seats(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, seats_available=10)
    booking = (await book(client, user_headers, event["id"], 4)).json()

    response = await client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)

    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"
    assert await seats_left(client, user_headers, event["id"]) == 10


async def test_cannot_cancel_a_booking_twice(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, seats_available=10)
    booking = (await book(client, user_headers, event["id"], 4)).json()
    await client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)

    response = await client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)

    assert response.status_code == 400
    assert response.json()["detail"] == "Booking is already cancelled"
    assert await seats_left(client, user_headers, event["id"]) == 10


async def test_only_the_booker_can_cancel(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, seats_available=10)
    booking = (await book(client, user_headers, event["id"], 2)).json()
    other_headers = await register_and_login(client, "other@example.com")

    for headers in (other_headers, admin_headers):
        response = await client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers)
        assert response.status_code == 403
        assert response.json()["detail"] == "You can only cancel your own bookings"
    assert await seats_left(client, user_headers, event["id"]) == 8


async def test_cannot_cancel_after_the_event_has_started(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, seats_available=10)
    booking = (await book(client, user_headers, event["id"], 2)).json()
    await client.put(f"/api/events/{event['id']}", json={"starts_at": iso_in(-1)}, headers=admin_headers)

    response = await client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)

    assert response.status_code == 400
    assert response.json()["detail"] == "Cannot cancel after the event has started"
    assert await seats_left(client, admin_headers, event["id"]) == 8


async def test_cancelling_a_missing_booking_returns_404(client: AsyncClient, user_headers: Headers) -> None:
    response = await client.post("/api/bookings/999/cancel", headers=user_headers)

    assert response.status_code == 404
    assert response.json()["detail"] == "Booking not found"
