"""Create the admin account and demo events. Safe to run more than once.

Usage (from backend/):  python -m app.seed
Admin credentials come from ADMIN_EMAIL / ADMIN_PASSWORD (see .env.example).
"""

import asyncio
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import build_engine, build_session_factory, create_tables
from app.models import Category, Event, Role, User
from app.security import hash_password

# (code, name, venue, category, days from now, hour UTC, price, seats, description)
DEMO_EVENTS: list[tuple[str, str, str, Category, int, int, str, int, str]] = [
    ("ROCK-NIGHT", "Rock Night Live", "Arena Hall, Bengaluru", Category.CONCERT, 6, 14,
     "1499.00", 250, "Three headline bands, one very loud evening."),
    ("JAZZ-RIVER", "Jazz by the River", "Riverside Amphitheatre, Pune", Category.CONCERT, 18, 13,
     "899.00", 120, "Open-air jazz as the sun goes down."),
    ("SYMPH-27", "City Symphony: Season Opener", "Royal Opera House, Mumbai", Category.CONCERT,
     45, 14, "2200.00", 80, "Beethoven's Seventh and a new commission."),
    ("PYCONF-27", "PyConf India", "Convention Centre, Hyderabad", Category.CONFERENCE, 25, 4,
     "3500.00", 400, "Two days of Python talks, workshops and sprints."),
    ("AI-SUMMIT", "Applied AI Summit", "Tech Park Auditorium, Chennai", Category.CONFERENCE, 60, 4,
     "4999.00", 150, "Practitioners on shipping AI systems responsibly."),
    ("CUP-FINAL", "Inter-City Cup Final", "National Stadium, Delhi", Category.SPORTS, 10, 13,
     "750.00", 1000, "The season decider under the lights."),
    ("CITY-MARATHON", "City Half Marathon", "Marine Drive, Mumbai", Category.SPORTS, 32, 1,
     "500.00", 2000, "21.1 km along the coast. Race kit included."),
    ("HAMLET-27", "Hamlet", "Rangashankara, Bengaluru", Category.THEATRE, 14, 14,
     "650.00", 90, "A stripped-back, modern-dress Hamlet."),
    ("IMPROV-NIGHT", "Improv Comedy Night", "The Little Theatre, Kolkata", Category.THEATRE, 3, 15,
     "400.00", 2, "Unscripted, unpredictable, almost sold out."),
]


async def seed(session: AsyncSession, settings: Settings) -> None:
    await _ensure_admin(session, settings)
    await _ensure_demo_events(session)
    await session.commit()


async def _ensure_admin(session: AsyncSession, settings: Settings) -> None:
    email = settings.admin_email.lower()
    admin = await session.scalar(select(User).where(User.email == email))
    if admin is None:
        session.add(
            User(
                name="Administrator",
                email=email,
                password_hash=hash_password(settings.admin_password, settings.bcrypt_rounds),
                role=Role.ADMIN,
            )
        )
    else:
        admin.role = Role.ADMIN


async def _ensure_demo_events(session: AsyncSession) -> None:
    existing = set(await session.scalars(select(Event.code)))
    today = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
    for code, name, venue, category, days, hour, price, seats, description in DEMO_EVENTS:
        if code in existing:
            continue
        session.add(
            Event(
                code=code,
                name=name,
                venue=venue,
                category=category,
                starts_at=(today + timedelta(days=days)).replace(hour=hour),
                price=Decimal(price),
                seats_available=seats,
                description=description,
            )
        )


async def main() -> None:  # pragma: no cover - thin CLI wrapper
    settings = get_settings()
    engine = build_engine(settings.database_url)
    await create_tables(engine)
    async with build_session_factory(engine)() as session:
        await seed(session, settings)
    await engine.dispose()
    print(f"Seeded admin {settings.admin_email} and {len(DEMO_EVENTS)} demo events.")


if __name__ == "__main__":  # pragma: no cover
    asyncio.run(main())
