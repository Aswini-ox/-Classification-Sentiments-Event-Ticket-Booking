import { describe, expect, it } from "vitest";
import { bookingBlocker, canCancel, formatDateTime, formatPrice } from "./rules";
import type { Booking, EventItem } from "./types";

const NOW = new Date("2027-03-10T12:00:00Z");

function event(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 1,
    code: "ROCK",
    name: "Rock Night",
    venue: "Arena Hall",
    category: "concert",
    starts_at: "2027-03-20T19:00:00Z",
    price: 49.5,
    seats_available: 10,
    description: "",
    ...overrides,
  };
}

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 7,
    event_id: 1,
    tickets: 2,
    unit_price: 49.5,
    total_price: 99,
    status: "confirmed",
    booked_at: "2027-03-01T10:00:00Z",
    cancelled_at: null,
    event: { id: 1, code: "ROCK", name: "Rock Night", venue: "Arena Hall", category: "concert", starts_at: "2027-03-20T19:00:00Z" },
    ...overrides,
  };
}

describe("bookingBlocker", () => {
  it("allows booking an upcoming event with seats", () => {
    expect(bookingBlocker(event(), NOW)).toBeNull();
  });

  it("blocks a sold-out event", () => {
    expect(bookingBlocker(event({ seats_available: 0 }), NOW)).toBe("Sold out");
  });

  it("blocks an event that has started", () => {
    expect(bookingBlocker(event({ starts_at: "2027-03-10T11:59:00Z" }), NOW)).toBe("Started");
  });

  it("reports started before sold out", () => {
    expect(bookingBlocker(event({ starts_at: "2027-03-01T00:00:00Z", seats_available: 0 }), NOW)).toBe("Started");
  });
});

describe("canCancel", () => {
  it("allows cancelling a confirmed booking for an upcoming event", () => {
    expect(canCancel(booking(), NOW)).toBe(true);
  });

  it("refuses an already cancelled booking", () => {
    expect(canCancel(booking({ status: "cancelled" }), NOW)).toBe(false);
  });

  it("refuses once the event has started", () => {
    const started = booking();
    started.event.starts_at = "2027-03-10T09:00:00Z";
    expect(canCancel(started, NOW)).toBe(false);
  });
});

describe("formatting", () => {
  it("formats prices as Indian rupees", () => {
    expect(formatPrice(1499)).toBe("₹1,499");
    expect(formatPrice(49.5)).toBe("₹49.50");
  });

  it("formats date and time in the given time zone", () => {
    expect(formatDateTime("2027-03-20T19:00:00Z", "Asia/Kolkata")).toBe("Sun 21 Mar 2027, 12:30 am");
  });
});
