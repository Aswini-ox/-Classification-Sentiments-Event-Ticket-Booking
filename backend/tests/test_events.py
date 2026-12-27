"""Event management: create, list, read, update and delete."""

from httpx import AsyncClient

from tests.conftest import Headers
from tests.factories import create_event, event_payload, iso_in


# --- access control --------------------------------------------------------


async def test_events_require_authentication(client: AsyncClient) -> None:
    response = await client.get("/api/events")

    assert response.status_code == 401


async def test_events_reject_invalid_token(client: AsyncClient) -> None:
    response = await client.get("/api/events", headers={"Authorization": "Bearer not-a-jwt"})

    assert response.status_code == 401


async def test_regular_user_cannot_create_event(client: AsyncClient, user_headers: Headers) -> None:
    response = await client.post("/api/events", json=event_payload(), headers=user_headers)

    assert response.status_code == 403
    assert response.json()["detail"] == "Admin access required"


# --- create ----------------------------------------------------------------


async def test_admin_creates_event(client: AsyncClient, admin_headers: Headers) -> None:
    event = await create_event(client, admin_headers)

    assert event["id"] > 0
    assert event["code"] == "ROCK-2027"
    assert event["name"] == "Rock Night"
    assert event["venue"] == "Arena Hall"
    assert event["category"] == "concert"
    assert event["price"] == 49.99
    assert event["seats_available"] == 100


async def test_event_code_is_normalised_to_upper_case(
    client: AsyncClient, admin_headers: Headers
) -> None:
    event = await create_event(client, admin_headers, code="  jazz-01 ")

    assert event["code"] == "JAZZ-01"


async def test_create_rejects_duplicate_event_code(
    client: AsyncClient, admin_headers: Headers
) -> None:
    await create_event(client, admin_headers, code="ROCK-2027")

    response = await client.post(
        "/api/events", json=event_payload(code="rock-2027", name="Other"), headers=admin_headers
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Event code 'ROCK-2027' already exists"


async def test_create_rejects_unknown_category(client: AsyncClient, admin_headers: Headers) -> None:
    response = await client.post(
        "/api/events", json=event_payload(category="circus"), headers=admin_headers
    )

    assert response.status_code == 422


async def test_create_rejects_negative_price(client: AsyncClient, admin_headers: Headers) -> None:
    response = await client.post(
        "/api/events", json=event_payload(price=-1), headers=admin_headers
    )

    assert response.status_code == 422


async def test_create_rejects_negative_seats(client: AsyncClient, admin_headers: Headers) -> None:
    response = await client.post(
        "/api/events", json=event_payload(seats_available=-5), headers=admin_headers
    )

    assert response.status_code == 422


# --- list and read -----------------------------------------------------------


async def test_list_shows_only_upcoming_events_soonest_first(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    await create_event(client, admin_headers, code="LATER", starts_at=iso_in(60))
    await create_event(client, admin_headers, code="SOON", starts_at=iso_in(2))
    await create_event(client, admin_headers, code="PAST", starts_at=iso_in(-1))

    response = await client.get("/api/events", headers=user_headers)

    assert response.status_code == 200
    assert [event["code"] for event in response.json()] == ["SOON", "LATER"]


async def test_get_event_by_id(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    created = await create_event(client, admin_headers)

    response = await client.get(f"/api/events/{created['id']}", headers=user_headers)

    assert response.status_code == 200
    assert response.json()["code"] == "ROCK-2027"


async def test_get_missing_event_returns_404(client: AsyncClient, user_headers: Headers) -> None:
    response = await client.get("/api/events/999", headers=user_headers)

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


# --- update ------------------------------------------------------------------


async def test_admin_updates_event_fields(client: AsyncClient, admin_headers: Headers) -> None:
    created = await create_event(client, admin_headers)

    response = await client.put(
        f"/api/events/{created['id']}",
        json={"name": "Rock Night II", "price": 59.5},
        headers=admin_headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Rock Night II"
    assert body["price"] == 59.5
    assert body["venue"] == "Arena Hall"  # untouched fields keep their value


async def test_update_rejects_code_used_by_another_event(
    client: AsyncClient, admin_headers: Headers
) -> None:
    await create_event(client, admin_headers, code="TAKEN")
    second = await create_event(client, admin_headers, code="MINE")

    response = await client.put(
        f"/api/events/{second['id']}", json={"code": "taken"}, headers=admin_headers
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Event code 'TAKEN' already exists"


async def test_update_may_keep_its_own_code(client: AsyncClient, admin_headers: Headers) -> None:
    created = await create_event(client, admin_headers, code="MINE")

    response = await client.put(
        f"/api/events/{created['id']}", json={"code": "MINE", "name": "Renamed"}, headers=admin_headers
    )

    assert response.status_code == 200


async def test_update_missing_event_returns_404(client: AsyncClient, admin_headers: Headers) -> None:
    response = await client.put("/api/events/999", json={"name": "x"}, headers=admin_headers)

    assert response.status_code == 404


async def test_regular_user_cannot_update_event(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    created = await create_event(client, admin_headers)

    response = await client.put(
        f"/api/events/{created['id']}", json={"name": "Hacked"}, headers=user_headers
    )

    assert response.status_code == 403


# --- delete ------------------------------------------------------------------


async def test_admin_deletes_event(client: AsyncClient, admin_headers: Headers) -> None:
    created = await create_event(client, admin_headers)

    response = await client.delete(f"/api/events/{created['id']}", headers=admin_headers)

    assert response.status_code == 204
    follow_up = await client.get(f"/api/events/{created['id']}", headers=admin_headers)
    assert follow_up.status_code == 404


async def test_delete_missing_event_returns_404(client: AsyncClient, admin_headers: Headers) -> None:
    response = await client.delete("/api/events/999", headers=admin_headers)

    assert response.status_code == 404


async def test_regular_user_cannot_delete_event(
    client: AsyncClient, admin_headers: Headers, user_headers: Headers
) -> None:
    created = await create_event(client, admin_headers)

    response = await client.delete(f"/api/events/{created['id']}", headers=user_headers)

    assert response.status_code == 403
