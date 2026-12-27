/** Client-side mirrors of the booking rules, used to enable or disable buttons.
 *  The API remains the authority: it re-checks every rule on each request. */

import type { Booking, EventItem } from "./types";

export type BookingBlocker = "Started" | "Sold out";

function hasStarted(startsAt: string, now: Date): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}

/** Why an event cannot be booked right now, or null if it can. */
export function bookingBlocker(event: EventItem, now: Date = new Date()): BookingBlocker | null {
  if (hasStarted(event.starts_at, now)) return "Started";
  if (event.seats_available <= 0) return "Sold out";
  return null;
}

export function canCancel(booking: Booking, now: Date = new Date()): boolean {
  return booking.status === "confirmed" && !hasStarted(booking.event.starts_at, now);
}

const wholeRupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const paiseRupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

export function formatPrice(amount: number): string {
  return Number.isInteger(amount) ? wholeRupees.format(amount) : paiseRupees.format(amount);
}

/** e.g. "Sun 21 Mar 2027, 12:30 am" in the viewer's (or the given) time zone. */
export function formatDateTime(iso: string, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")} ${part("year")}, ${part("hour")}:${part("minute")} ${part("dayPeriod").toLowerCase()}`;
}


/** Parts of a date for the ticket stub: big day number, short month, weekday and time. */
export function stubDate(iso: string): { day: string; month: string; weekday: string; time: string } {
  const date = new Date(iso);
  return {
    day: String(date.getDate()),
    month: date.toLocaleString("en-GB", { month: "short" }),
    weekday: date.toLocaleString("en-GB", { weekday: "short" }),
    time: date.toLocaleString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase(),
  };
}

export function categoryLabel(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}
