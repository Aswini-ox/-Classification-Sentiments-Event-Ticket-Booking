"""Booking endpoints: book tickets, list my bookings, cancel a booking."""

from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.dependencies import CurrentUser, SessionDep
from app.schemas import BookingOut, BookingRequest
from app.services.booking_service import BookingService

router = APIRouter(prefix="/api", tags=["bookings"])


def get_booking_service(session: SessionDep) -> BookingService:
    return BookingService(session)


BookingServiceDep = Annotated[BookingService, Depends(get_booking_service)]


@router.post(
    "/events/{event_id}/book", response_model=BookingOut, status_code=status.HTTP_201_CREATED
)
async def book_tickets(
    event_id: int, data: BookingRequest, user: CurrentUser, service: BookingServiceDep
) -> BookingOut:
    return BookingOut.model_validate(await service.book(user, event_id, data.tickets))


@router.get("/bookings/me", response_model=list[BookingOut])
async def my_bookings(user: CurrentUser, service: BookingServiceDep) -> list[BookingOut]:
    return [BookingOut.model_validate(booking) for booking in await service.list_for_user(user)]


@router.post("/bookings/{booking_id}/cancel", response_model=BookingOut)
async def cancel_booking(
    booking_id: int, user: CurrentUser, service: BookingServiceDep
) -> BookingOut:
    return BookingOut.model_validate(await service.cancel(user, booking_id))
