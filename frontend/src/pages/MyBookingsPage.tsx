import { useEffect, useState } from "react";
import { Link } from "react-router";
import { CATEGORY_TEXT } from "../components/categoryStyles";
import { Notice } from "../components/Notice";
import { api } from "../lib/api";
import { canCancel, formatDateTime, formatPrice } from "../lib/rules";
import type { Booking } from "../lib/types";

const plural = (n: number) => `${n} ticket${n === 1 ? "" : "s"}`;

interface RowProps {
  booking: Booking;
  /** True only for the booking the user just cancelled, so the stamp animates once. */
  justCancelled: boolean;
  onCancel: (b: Booking) => Promise<void>;
}

function BookingRow({ booking, justCancelled, onCancel }: RowProps) {
  const [confirming, setConfirming] = useState(false);
  const cancelled = booking.status === "cancelled";

  return (
    <li className={`relative flex flex-col gap-4 overflow-hidden rounded-2xl bg-stock p-5 sm:flex-row sm:items-center sm:p-6 ${cancelled ? "text-ink-soft" : ""}`}>
      <div className="flex-1">
        <p className={`text-sm font-semibold ${CATEGORY_TEXT[booking.event.category]}`}>{booking.event.code}</p>
        <h2 className="text-xl font-bold text-ink">{booking.event.name}</h2>
        <p>{booking.event.venue}</p>
        <p className="text-sm">{formatDateTime(booking.event.starts_at)}</p>
      </div>
      <div className="sm:text-right">
        <p className="font-semibold">{plural(booking.tickets)}</p>
        <p className="font-display text-2xl font-bold text-ink">{formatPrice(booking.total_price)}</p>
        <p className="text-xs">Booked {formatDateTime(booking.booked_at)}</p>
      </div>

      {cancelled ? (
        <span className={`${justCancelled ? "stamp " : ""}absolute top-4 right-4 rotate-[-8deg] rounded-md border-2 border-danger px-2 py-0.5 font-display text-lg font-extrabold text-danger sm:static`}>
          Cancelled
        </span>
      ) : canCancel(booking) ? (
        confirming ? (
          <div className="flex gap-2">
            <button type="button" onClick={() => onCancel(booking)} className="rounded-lg bg-danger px-4 py-2 font-semibold text-white">
              Yes, cancel {plural(booking.tickets)}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-lg px-3 py-2 font-semibold hover:bg-paper">
              Keep booking
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} aria-label={`Cancel booking for ${booking.event.name}`}
            className="rounded-lg border border-line px-4 py-2 font-semibold hover:border-danger hover:text-danger">
            Cancel
          </button>
        )
      ) : (
        <span className="rounded-md bg-paper px-2 py-1 text-sm font-semibold">Event over</span>
      )}
    </li>
  );
}

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [justCancelled, setJustCancelled] = useState<number | null>(null);

  useEffect(() => {
    api.myBookings().then(setBookings, (err: Error) => {
      setMessage({ tone: "error", text: err.message });
      setBookings([]);
    });
  }, []);

  const cancel = async (booking: Booking) => {
    try {
      const updated = await api.cancelBooking(booking.id);
      setBookings((list) => list?.map((b) => (b.id === updated.id ? updated : b)) ?? null);
      setJustCancelled(updated.id);
      setMessage({ tone: "success", text: `Booking cancelled. ${plural(booking.tickets)} released.` });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not cancel" });
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-extrabold sm:text-5xl">My bookings</h1>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {bookings === null ? (
        <p className="text-ink-soft">Loading bookings…</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-line p-10 text-center">
          <p className="text-ink-soft">You haven't booked anything yet.</p>
          <Link to="/events" className="mt-4 inline-block rounded-lg bg-ink px-5 py-2.5 font-semibold text-white">Browse events</Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {bookings.map((booking) => (
            <BookingRow key={booking.id} booking={booking} justCancelled={booking.id === justCancelled} onCancel={cancel} />
          ))}
        </ul>
      )}
    </div>
  );
}
