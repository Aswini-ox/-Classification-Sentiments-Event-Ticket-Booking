# Turnstile: Event Ticket Booking System

A full-stack event ticket booking application built for the Incubyte TDD kata.

Users register, sign in, browse and search upcoming events, book tickets and cancel their bookings. Admins manage the event catalogue and add seats.

| Layer | Technology |
|---|---|
| Backend | Python 3.11, FastAPI, SQLAlchemy 2 (async), SQLite (file database), JWT (PyJWT), bcrypt |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router |
| Testing | pytest + pytest-asyncio + httpx (backend), Vitest + Testing Library (frontend) |

![Events dashboard](docs/screenshots/02-events.png)

## Features

**Signed-in users**
- Register and log in with token-based (JWT) authentication.
- See all upcoming events, soonest first.
- Search by name, venue, category, date range and price range. Filters combine.
- Book tickets from a dialog with a quantity picker and a live total. The Book button is disabled when an event is sold out or has already started.
- View "My bookings" and cancel bookings that can still be cancelled.

**Admins**
- Add, update and delete events.
- Add seats to an event.

## Running locally

Requirements: Python 3.11+ and Node.js 20+.

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   |   macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env        # optional, every setting has a development default
python -m app.seed          # creates the admin account and demo events
uvicorn app.main:app --reload --port 8000
```

- API docs (Swagger UI): http://localhost:8000/docs
- The admin login comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD`; see `backend/.env.example` for the defaults.
- Registration always creates a regular user. The seed command is the only way to create an admin.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

- Open http://localhost:5173.
- The dev server forwards `/api` requests to `http://localhost:8000`.
- If the API runs on a different port, set `API_URL`, for example `API_URL=http://localhost:8001 npm run dev`.

### Tests

```bash
cd backend  && pytest --cov        # backend suite with coverage
cd frontend && npm test            # frontend suite
cd frontend && npm run coverage    # frontend suite with coverage
```

## API

Every endpoint except register and login needs an `Authorization: Bearer <token>` header.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create an account (always role `user`) |
| POST | `/api/auth/login` | Public | Returns a JWT and the user profile |
| GET | `/api/events` | User | Upcoming events, soonest first |
| GET | `/api/events/search` | User | Query parameters: `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price` |
| GET | `/api/events/:id` | User | A single event |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Update an event (partial updates allowed) |
| DELETE | `/api/events/:id` | Admin | Delete an event and its bookings |
| POST | `/api/events/:id/book` | User | Body `{ "tickets": 2 }` |
| POST | `/api/events/:id/add-seats` | Admin | Body `{ "seats": 50 }` |
| GET | `/api/bookings/me` | User | The caller's bookings, newest first |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel a booking |

Errors use one shape, `{ "detail": "readable message" }`. The status codes are:

| Status | Meaning |
|---|---|
| 400 | A business rule was broken |
| 401 | Not authenticated |
| 403 | Not allowed |
| 404 | Not found |
| 409 | Duplicate |
| 422 | Invalid input |

## Business rules and how they are enforced

| Rule | Implementation |
|---|---|
| **Unique event code** | Codes are trimmed and upper-cased, then checked on create and update. A database unique index backs this up. A duplicate returns 409 with `Event code '<CODE>' already exists`. |
| **Ticket count** | Must be a whole number of at least 1. Strict validation rejects `0`, negatives, `2.5`, `"2"`, `true` and `null`. Asking for more than the seats available returns `Only N seats available`. Seats never change on a rejected request. |
| **No overselling** | Seats are reserved with one conditional SQL update: `seats_available = seats_available - n` WHERE `seats_available >= n` AND the event has not started. A test fires six concurrent bookings at ten seats and checks that exactly three succeed. |
| **No past events** | An event that has started cannot be booked (`Event has already started`). |
| **Booking record** | Each booking stores the user, the event, the ticket count, the unit price and total price at booking time, the booking time, and a status (`confirmed` or `cancelled`). Changing an event's price later does not change existing totals. |
| **Cancellation** | Only the user who made the booking can cancel it (others, including admins, get 403). It must happen before the event starts, and only once. Cancelling returns the tickets to the event. A conditional update means simultaneous cancel requests release the tickets only once. |

## Project structure

```
backend/
  app/
    main.py           application factory
    config.py         settings (environment variables / .env)
    database.py       async engine and session setup
    models.py         User, Event, Booking
    schemas.py        request and response validation
    security.py       password hashing and JWT helpers
    dependencies.py   current-user and admin guards
    errors.py         domain errors mapped to HTTP status codes
    services/         business logic (auth, events, bookings)
    routers/          HTTP endpoints
    seed.py           admin account and demo data
  tests/              pytest suites
frontend/
  src/
    lib/              API client, types, booking rules, formatting
    auth/             session storage and auth context
    components/       ticket card, booking dialog, search bar, event form, modal
    pages/            sign in / register, events, my bookings, admin
docs/
  screenshots/        application screenshots
  backend-tests.txt   full backend test output
  frontend-tests.txt  full frontend test output
```

### Design notes

- **Layered backend.** Routers handle HTTP only. Services contain the business rules and raise domain errors (`ConflictError`, `BusinessRuleError`, `NotFoundError`, ...). A single handler maps those errors to HTTP responses, so services stay independent of the web framework.
- **Tests run against a real database.** Each test gets its own SQLite file through the application factory, so the actual SQL is tested, including the concurrency guards.
- **Times are always UTC.** Event times are stored and returned in UTC with an explicit offset, and the frontend shows them in the viewer's local time.
- **The frontend mirrors the rules but doesn't own them.** It disables buttons for a better experience; the API re-checks every rule.
- **Visual design.** Each event is drawn as a paper ticket: a perforated edge and a coloured stub showing the date and price, with one colour per category. The layout is responsive down to phone width, keyboard focus is visible, and reduced-motion preferences are respected.

## Test report

The full output is in [docs/backend-tests.txt](docs/backend-tests.txt) and [docs/frontend-tests.txt](docs/frontend-tests.txt).

| Suite | Tests | Result | Coverage |
|---|---|---|---|
| Backend (pytest) | 83 | All passing | 99% lines |
| Frontend (Vitest) | 51 | All passing | 89% statements, 85% branches |

Backend test files:

| File | What it covers |
|---|---|
| `test_auth.py` | Registration and login |
| `test_events.py` | Event CRUD and access control |
| `test_event_search.py` | Search filters |
| `test_bookings.py` | Booking, add seats, my bookings, cancellation, concurrency |
| `test_hardening.py` | Expired and forged tokens, time zones, startup, racing cancellations |
| `test_seed.py` | The seed command |

Frontend test files:

| File | What it covers |
|---|---|
| `lib/api.test.ts`, `lib/rules.test.ts` | The API client and booking rules |
| `components/EventTicket.test.tsx`, `components/BookingDialog.test.tsx` | The ticket card and booking dialog |
| `pages/AuthPages.test.tsx` | Sign in, register and route guards |
| `pages/EventsPage.test.tsx` | Listing, search and booking |
| `pages/MyBookingsPage.test.tsx` | Cancellation rules and flow |
| `pages/AdminPage.test.tsx` | Admin create, add seats and delete |

## Screenshots

| | |
|---|---|
| Sign in<br>![Sign in](docs/screenshots/01-sign-in.png) | Search: concerts under ₹1,500<br>![Search](docs/screenshots/03-search.png) |
| Booking dialog<br>![Booking dialog](docs/screenshots/04-booking-dialog.png) | Booking confirmed<br>![Booked](docs/screenshots/05-booked.png) |
| My bookings<br>![My bookings](docs/screenshots/06-my-bookings.png) | Admin: manage events<br>![Admin](docs/screenshots/07-admin.png) |
| Admin: edit event<br>![Edit event](docs/screenshots/08-admin-edit.png) | Mobile<br>![Mobile](docs/screenshots/09-mobile.png) |

## Development process

The backend was built test-first, and the commit history shows the cycle:

1. `test:` commits add failing tests.
2. `feat:` / `fix:` commits make them pass.
3. `refactor:` commits clean up with the tests still green.

Two examples from that history:

- An edge-case test exposed a real bug: event times sent without a time zone were echoed back without one. A failing test was committed first, then the fix.
- A refactor made the bcrypt cost configurable, which cut the backend suite from about 20s to under 4s without changing behaviour.

## My AI Usage

**Tool used:** Claude Code (Anthropic's coding agent, running in VS Code). The models were Claude Fable 5.2 at the start of the session and Claude Opus 5.5 for the rest. Every commit made with its help carries a `Co-authored-by` trailer.

**How it was used:**
- **Planning:** turning the kata into a design (stack, layers, how to prevent overselling, how admins are created).
- **Backend:** writing the failing tests first for each feature, then the implementation and refactors, and running the suite at each step.
- **Debugging:** test-run slowness (bcrypt cost, SQLite disk sync on Windows), a coverage-tracking gap with async SQLAlchemy, a time-zone bug, and a port conflict.
- **Frontend:** the visual design (ticket-style cards, palette, typography), components, pages and their tests.
- **Screenshots and the test report:** produced by driving the running application.

The complete, unedited chat history is in the [`prompts/`](prompts/) folder.

**Reflection:**

<!-- Write your own reflection here: how AI changed your workflow, what you checked or changed yourself, what worked well, and what you would do differently. -->
