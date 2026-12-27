"""Event catalogue rules: unique codes, upcoming-only listing, CRUD."""

from datetime import UTC, datetime

from sqlalchemy import ColumnElement, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.errors import ConflictError, InvalidRequestError, NotFoundError
from app.models import Event
from app.schemas import EventCreate, EventSearch, EventUpdate


class EventService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, data: EventCreate) -> Event:
        await self._ensure_code_is_free(data.code)
        event = Event(**data.model_dump())
        self._session.add(event)
        await self._session.commit()
        return event

    async def list_upcoming(self) -> list[Event]:
        return await self.search(EventSearch())

    async def search(self, criteria: EventSearch) -> list[Event]:
        """Upcoming events matching every given criterion, soonest first."""
        _validate_ranges(criteria)
        query = (
            select(Event)
            .where(Event.starts_at > datetime.now(UTC), *_filters(criteria))
            .order_by(Event.starts_at, Event.id)
        )
        return list(await self._session.scalars(query))

    async def get(self, event_id: int) -> Event:
        event = await self._session.get(Event, event_id)
        if event is None:
            raise NotFoundError("Event not found")
        return event

    async def update(self, event_id: int, data: EventUpdate) -> Event:
        event = await self.get(event_id)
        changes = data.model_dump(exclude_unset=True, exclude_none=True)
        if "code" in changes:
            await self._ensure_code_is_free(changes["code"], ignore_event_id=event.id)
        for field, value in changes.items():
            setattr(event, field, value)
        await self._session.commit()
        return event

    async def add_seats(self, event_id: int, seats: int) -> Event:
        event = await self.get(event_id)
        # Increment in SQL so a concurrent booking's decrement is never overwritten.
        await self._session.execute(
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + seats)
        )
        await self._session.commit()
        await self._session.refresh(event)
        return event

    async def delete(self, event_id: int) -> None:
        event = await self.get(event_id)
        await self._session.delete(event)
        await self._session.commit()

    async def _ensure_code_is_free(self, code: str, ignore_event_id: int | None = None) -> None:
        query = select(Event.id).where(Event.code == code)
        if ignore_event_id is not None:
            query = query.where(Event.id != ignore_event_id)
        if await self._session.scalar(query) is not None:
            raise ConflictError(f"Event code '{code}' already exists")


def _validate_ranges(criteria: EventSearch) -> None:
    if (
        criteria.min_price is not None
        and criteria.max_price is not None
        and criteria.min_price > criteria.max_price
    ):
        raise InvalidRequestError("min_price cannot be greater than max_price")
    if criteria.date_from and criteria.date_to and criteria.date_from > criteria.date_to:
        raise InvalidRequestError("date_from cannot be after date_to")


def _contains_ignoring_case(column: ColumnElement[str], text: str) -> ColumnElement[bool]:
    # autoescape stops user-typed % and _ from acting as LIKE wildcards.
    return func.lower(column).contains(text.strip().lower(), autoescape=True)


def _filters(criteria: EventSearch) -> list[ColumnElement[bool]]:
    filters: list[ColumnElement[bool]] = []
    if criteria.name:
        filters.append(_contains_ignoring_case(Event.name, criteria.name))
    if criteria.venue:
        filters.append(_contains_ignoring_case(Event.venue, criteria.venue))
    if criteria.category:
        filters.append(Event.category == criteria.category)
    if criteria.date_from:
        filters.append(Event.starts_at >= criteria.date_from)
    if criteria.date_to:
        filters.append(Event.starts_at <= criteria.date_to)
    if criteria.min_price is not None:
        filters.append(Event.price >= criteria.min_price)
    if criteria.max_price is not None:
        filters.append(Event.price <= criteria.max_price)
    return filters
