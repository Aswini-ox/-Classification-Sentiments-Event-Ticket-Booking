"""Application factory for the ticket booking API."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import build_engine, build_session_factory, create_tables
from app.errors import register_error_handlers
from app.routers import auth, bookings, events


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    await create_tables(app.state.engine)
    yield
    await app.state.engine.dispose()


def create_app(database_url: str | None = None) -> FastAPI:
    """Build the API. Tests pass their own database_url to stay isolated."""
    settings = get_settings()
    app = FastAPI(title="Event Ticket Booking API", lifespan=lifespan)
    app.state.engine = build_engine(database_url or settings.database_url)
    app.state.session_factory = build_session_factory(app.state.engine)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_error_handlers(app)
    app.include_router(auth.router)
    app.include_router(events.router)
    app.include_router(bookings.router)
    return app


app = create_app()
