"""Request and response bodies."""

from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, StrictInt

from app.models import BookingStatus, Category, Role


class RegisterRequest(BaseModel):
    # Unknown fields such as "role" are ignored, so nobody can register as admin.
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: Role


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


def _normalise_code(code: str) -> str:
    return code.strip().upper()


def _as_utc(value: datetime) -> datetime:
    """Treat a datetime without an offset as UTC and convert others to UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


UTCDatetime = Annotated[datetime, AfterValidator(_as_utc)]
EventCode = Annotated[str, Field(min_length=1, max_length=32), AfterValidator(_normalise_code)]
Price = Annotated[Decimal, Field(ge=0, max_digits=10, decimal_places=2)]
Seats = Annotated[int, Field(ge=0)]


class EventCreate(BaseModel):
    code: EventCode
    name: str = Field(min_length=1, max_length=200)
    venue: str = Field(min_length=1, max_length=200)
    category: Category
    starts_at: UTCDatetime
    price: Price
    seats_available: Seats
    description: str = Field(default="", max_length=2000)


class EventUpdate(BaseModel):
    """Every field is optional: only the fields sent are changed."""

    code: EventCode | None = None
    name: str | None = Field(default=None, min_length=1, max_length=200)
    venue: str | None = Field(default=None, min_length=1, max_length=200)
    category: Category | None = None
    starts_at: UTCDatetime | None = None
    price: Price | None = None
    seats_available: Seats | None = None
    description: str | None = Field(default=None, max_length=2000)


class EventSearch(BaseModel):
    """Query parameters for GET /api/events/search. Every filter is optional."""

    name: str | None = None
    venue: str | None = None
    category: Category | None = None
    date_from: UTCDatetime | None = None
    date_to: UTCDatetime | None = None
    min_price: Decimal | None = Field(default=None, ge=0)
    max_price: Decimal | None = Field(default=None, ge=0)


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    category: Category
    starts_at: datetime
    price: float
    seats_available: int
    description: str


# StrictInt: "2", 2.5 and true are all rejected, only a real whole number is accepted.
PositiveWholeNumber = Annotated[StrictInt, Field(ge=1)]


class BookingRequest(BaseModel):
    tickets: PositiveWholeNumber


class AddSeatsRequest(BaseModel):
    seats: PositiveWholeNumber


class EventSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    category: Category
    starts_at: datetime


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    tickets: int
    unit_price: float
    total_price: float
    status: BookingStatus
    booked_at: datetime
    cancelled_at: datetime | None
    event: EventSummary
