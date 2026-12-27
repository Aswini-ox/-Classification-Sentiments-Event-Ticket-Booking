"""Event endpoints. Reading needs a logged-in user; changing needs an admin."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from app.dependencies import AdminUser, CurrentUser, SessionDep
from app.schemas import AddSeatsRequest, EventCreate, EventOut, EventSearch, EventUpdate
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events", tags=["events"])


def get_event_service(session: SessionDep) -> EventService:
    return EventService(session)


EventServiceDep = Annotated[EventService, Depends(get_event_service)]


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
async def create_event(data: EventCreate, _: AdminUser, service: EventServiceDep) -> EventOut:
    return EventOut.model_validate(await service.create(data))


@router.get("", response_model=list[EventOut])
async def list_events(_: CurrentUser, service: EventServiceDep) -> list[EventOut]:
    return [EventOut.model_validate(event) for event in await service.list_upcoming()]


# Declared before /{event_id} so "search" is not parsed as an event id.
@router.get("/search", response_model=list[EventOut])
async def search_events(
    criteria: Annotated[EventSearch, Query()], _: CurrentUser, service: EventServiceDep
) -> list[EventOut]:
    return [EventOut.model_validate(event) for event in await service.search(criteria)]


@router.get("/{event_id}", response_model=EventOut)
async def get_event(event_id: int, _: CurrentUser, service: EventServiceDep) -> EventOut:
    return EventOut.model_validate(await service.get(event_id))


@router.put("/{event_id}", response_model=EventOut)
async def update_event(
    event_id: int, data: EventUpdate, _: AdminUser, service: EventServiceDep
) -> EventOut:
    return EventOut.model_validate(await service.update(event_id, data))


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_event(event_id: int, _: AdminUser, service: EventServiceDep) -> Response:
    await service.delete(event_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{event_id}/add-seats", response_model=EventOut)
async def add_seats(
    event_id: int, data: AddSeatsRequest, _: AdminUser, service: EventServiceDep
) -> EventOut:
    return EventOut.model_validate(await service.add_seats(event_id, data.seats))
