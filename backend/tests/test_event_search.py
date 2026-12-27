"""GET /api/events/search: filter upcoming events by any combination of criteria."""

import pytest
from httpx import AsyncClient

from tests.conftest import Headers
from tests.factories import event_payload, iso_in


@pytest.fixture
async def catalogue(client: AsyncClient, admin_headers: Headers) -> None:
    events = [
        event_payload(code="ROCK", name="Rock Night", venue="Arena Hall", category="concert",
                      starts_at=iso_in(5), price=50),
        event_payload(code="JAZZ", name="Jazz by the River", venue="River Stage",
                      category="concert", starts_at=iso_in(20), price=30),
        event_payload(code="PYCON", name="PyCon India", venue="Convention Centre",
                      category="conference", starts_at=iso_in(40), price=120),
        event_payload(code="FINAL", name="Cup Final", venue="Arena Hall", category="sports",
                      starts_at=iso_in(60), price=80),
        event_payload(code="OLD", name="Old Rock Show", venue="Arena Hall", category="concert",
                      starts_at=iso_in(-3), price=10),
    ]
    for event in events:
        response = await client.post("/api/events", json=event, headers=admin_headers)
        assert response.status_code == 201, response.text


async def search(client: AsyncClient, headers: Headers, **params: object) -> list[str]:
    response = await client.get("/api/events/search", params=params, headers=headers)
    assert response.status_code == 200, response.text
    return [event["code"] for event in response.json()]


@pytest.mark.usefixtures("catalogue")
class TestSearch:
    async def test_no_filters_returns_all_upcoming(self, client: AsyncClient, user_headers: Headers) -> None:
        assert await search(client, user_headers) == ["ROCK", "JAZZ", "PYCON", "FINAL"]

    async def test_name_matches_partially_ignoring_case(self, client: AsyncClient, user_headers: Headers) -> None:
        assert await search(client, user_headers, name="rOcK") == ["ROCK"]

    async def test_venue_matches_partially(self, client: AsyncClient, user_headers: Headers) -> None:
        assert await search(client, user_headers, venue="arena") == ["ROCK", "FINAL"]

    async def test_category_matches_exactly(self, client: AsyncClient, user_headers: Headers) -> None:
        assert await search(client, user_headers, category="concert") == ["ROCK", "JAZZ"]

    async def test_date_range_filters_by_start_time(self, client: AsyncClient, user_headers: Headers) -> None:
        codes = await search(client, user_headers, date_from=iso_in(10), date_to=iso_in(50))

        assert codes == ["JAZZ", "PYCON"]

    async def test_price_range_is_inclusive(self, client: AsyncClient, user_headers: Headers) -> None:
        assert await search(client, user_headers, min_price=30, max_price=80) == ["ROCK", "JAZZ", "FINAL"]

    async def test_filters_combine(self, client: AsyncClient, user_headers: Headers) -> None:
        codes = await search(client, user_headers, venue="Arena", category="sports", max_price=100)

        assert codes == ["FINAL"]

    async def test_past_events_are_never_returned(self, client: AsyncClient, user_headers: Headers) -> None:
        assert await search(client, user_headers, name="Old Rock") == []

    async def test_rejects_min_price_above_max_price(self, client: AsyncClient, user_headers: Headers) -> None:
        response = await client.get(
            "/api/events/search", params={"min_price": 100, "max_price": 10}, headers=user_headers
        )

        assert response.status_code == 422
        assert response.json()["detail"] == "min_price cannot be greater than max_price"

    async def test_rejects_date_from_after_date_to(self, client: AsyncClient, user_headers: Headers) -> None:
        response = await client.get(
            "/api/events/search",
            params={"date_from": iso_in(50), "date_to": iso_in(10)},
            headers=user_headers,
        )

        assert response.status_code == 422
        assert response.json()["detail"] == "date_from cannot be after date_to"

    async def test_rejects_unknown_category(self, client: AsyncClient, user_headers: Headers) -> None:
        response = await client.get(
            "/api/events/search", params={"category": "circus"}, headers=user_headers
        )

        assert response.status_code == 422


async def test_search_requires_authentication(client: AsyncClient) -> None:
    response = await client.get("/api/events/search")

    assert response.status_code == 401
