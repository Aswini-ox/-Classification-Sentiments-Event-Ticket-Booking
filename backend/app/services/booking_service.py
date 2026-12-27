"""Booking rules: who may book or cancel, when, and how seats move.

Seat counts are changed with conditional UPDATE statements
("... WHERE seats_available >= :tickets") instead of read-modify-write, so
two requests racing for the last seats can never oversell an event.
"""

from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.errors import BusinessRuleError, NotFoundError, PermissionDeniedError
from app.models import Booking, BookingStatus, Event, User


class BookingService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def book(self, user: User, event_id: int, tickets: int) -> Booking:
        event = await self._get_event(event_id)
        if _has_started(event):
            raise BusinessRuleError("Event has already started")

        reserved = await self._session.execute(
            update(Event)
            .where(
                Event.id == event_id,
                Event.seats_available >= tickets,
                Event.starts_at > datetime.now(UTC),
            )
            .values(seats_available=Event.seats_available - tickets)
        )
        if reserved.rowcount == 0:
            await self._session.rollback()
            await self._session.refresh(event)
            raise _not_enough_seats(event)

        await self._session.refresh(event)
        booking = Booking(
            user_id=user.id,
            event=event,
            tickets=tickets,
            unit_price=event.price,
            total_price=event.price * tickets,
            status=BookingStatus.CONFIRMED,
        )
        self._session.add(booking)
        await self._session.commit()
        return booking

    async def list_for_user(self, user: User) -> list[Booking]:
        query = (
            select(Booking)
            .where(Booking.user_id == user.id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        )
        return list(await self._session.scalars(query))

    async def cancel(self, user: User, booking_id: int) -> Booking:
        booking = await self._session.get(Booking, booking_id)
        if booking is None:
            raise NotFoundError("Booking not found")
        if booking.user_id != user.id:
            raise PermissionDeniedError("You can only cancel your own bookings")
        if booking.status == BookingStatus.CANCELLED:
            raise BusinessRuleError("Booking is already cancelled")
        if _has_started(booking.event):
            raise BusinessRuleError("Cannot cancel after the event has started")

        # Flip the status only if it is still confirmed, so a double submit
        # cannot return the same tickets twice.
        cancelled = await self._session.execute(
            update(Booking)
            .where(Booking.id == booking_id, Booking.status == BookingStatus.CONFIRMED)
            .values(status=BookingStatus.CANCELLED, cancelled_at=datetime.now(UTC))
        )
        if cancelled.rowcount == 0:
            await self._session.rollback()
            raise BusinessRuleError("Booking is already cancelled")
        await self._session.execute(
            update(Event)
            .where(Event.id == booking.event_id)
            .values(seats_available=Event.seats_available + booking.tickets)
        )
        await self._session.commit()
        await self._session.refresh(booking)
        await self._session.refresh(booking.event)
        return booking

    async def _get_event(self, event_id: int) -> Event:
        event = await self._session.get(Event, event_id)
        if event is None:
            raise NotFoundError("Event not found")
        return event


def _has_started(event: Event) -> bool:
    return event.starts_at <= datetime.now(UTC)


def _not_enough_seats(event: Event) -> BusinessRuleError:
    if _has_started(event):
        return BusinessRuleError("Event has already started")
    if event.seats_available == 0:
        return BusinessRuleError("Event is sold out")
    return BusinessRuleError(f"Only {event.seats_available} seats available")
