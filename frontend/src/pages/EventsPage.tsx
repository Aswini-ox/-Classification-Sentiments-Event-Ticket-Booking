import { useCallback, useEffect, useState } from "react";
import { BookingDialog } from "../components/BookingDialog";
import { EventTicket } from "../components/EventTicket";
import { Notice } from "../components/Notice";
import { SearchBar } from "../components/SearchBar";
import { api } from "../lib/api";
import type { EventItem, SearchFilters } from "../lib/types";

export function EventsPage() {
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [filters, setFilters] = useState<SearchFilters | null>(null);
  const [booking, setBooking] = useState<EventItem | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async (active: SearchFilters | null) => {
    try {
      setEvents(active ? await api.searchEvents(active) : await api.listEvents());
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Could not load events" });
      setEvents([]);
    }
  }, []);

  useEffect(() => {
    void load(filters);
  }, [filters, load]);

  const confirmBooking = async (tickets: number) => {
    if (!booking) return;
    await api.book(booking.id, tickets);
    setMessage({ tone: "success", text: `Booked ${tickets} ticket${tickets === 1 ? "" : "s"} for ${booking.name}` });
    setBooking(null);
    await load(filters);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-extrabold sm:text-5xl">What's on</h1>
        <p className="mt-2 max-w-prose text-lg text-ink-soft">Concerts, conferences, matches and plays with seats still open.</p>
      </div>

      <SearchBar onSearch={(f) => { setMessage(null); setFilters({ ...f }); }} onClear={() => setFilters(null)} />

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      {events === null ? (
        <p className="text-ink-soft">Loading events…</p>
      ) : events.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-line p-10 text-center text-ink-soft">
          {filters ? "No events match these filters." : "No upcoming events yet."}
        </p>
      ) : (
        <section aria-label="Events">
          <p className="mb-4 text-sm font-medium text-ink-soft">
            {events.length} event{events.length === 1 ? "" : "s"}
          </p>
          <div className="grid gap-6 lg:grid-cols-2">
            {events.map((event) => (
              <EventTicket key={event.id} event={event} onBook={setBooking} />
            ))}
          </div>
        </section>
      )}

      {booking && <BookingDialog event={booking} onConfirm={confirmBooking} onClose={() => setBooking(null)} />}
    </div>
  );
}
