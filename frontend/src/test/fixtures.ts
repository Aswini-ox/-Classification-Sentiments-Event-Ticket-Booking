import type { Booking, EventItem } from "../lib/types";

export function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 1,
    code: "ROCK-NIGHT",
    name: "Rock Night Live",
    venue: "Arena Hall, Bengaluru",
    category: "concert",
    starts_at: "2099-03-20T14:00:00Z",
    price: 1499,
    seats_available: 250,
    description: "Three headline bands.",
    ...overrides,
  };
}

export function makeBooking(overrides: Partial<Booking> = {}): Booking {
  const event = makeEvent();
  return {
    id: 11,
    event_id: event.id,
    tickets: 2,
    unit_price: event.price,
    total_price: event.price * 2,
    status: "confirmed",
    booked_at: "2099-03-01T10:00:00Z",
    cancelled_at: null,
    event: {
      id: event.id,
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: event.starts_at,
    },
    ...overrides,
  };
}
