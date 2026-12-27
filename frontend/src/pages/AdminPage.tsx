import { type FormEvent, useCallback, useEffect, useState } from "react";
import { CATEGORY_TEXT } from "../components/categoryStyles";
import { EventForm } from "../components/EventForm";
import { Notice } from "../components/Notice";
import { api } from "../lib/api";
import { formatDateTime, formatPrice } from "../lib/rules";
import type { EventInput, EventItem } from "../lib/types";

type Message = { tone: "success" | "error"; text: string } | null;

function AddSeats({ event, onAdd }: { event: EventItem; onAdd: (seats: number) => Promise<void> }) {
  const [seats, setSeats] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await onAdd(Number(seats));
    setSeats("");
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <label className="sr-only" htmlFor={`seats-${event.id}`}>Seats to add to {event.name}</label>
      <input id={`seats-${event.id}`} type="number" min={1} step={1} required value={seats}
        onChange={(e) => setSeats(e.target.value)} placeholder="+ seats"
        className="w-24 rounded-lg border border-line px-2 py-1.5" />
      <button type="submit" className="rounded-lg border border-line px-3 py-1.5 font-semibold hover:bg-paper">Add</button>
    </form>
  );
}

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [editing, setEditing] = useState<EventItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [message, setMessage] = useState<Message>(null);

  const load = useCallback(() => api.listEvents().then(setEvents), []);
  useEffect(() => {
    void load();
  }, [load]);

  /** Runs an admin action, reloads the list, and reports the outcome. */
  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      setMessage({ tone: "success", text: success });
      await load();
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Something went wrong" });
    }
  };

  const save = async (input: EventInput) => {
    if (editing === "new") await api.createEvent(input);
    else if (editing) await api.updateEvent(editing.id, input);
    setMessage({ tone: "success", text: editing === "new" ? `Created ${input.name}` : `Saved ${input.name}` });
    setEditing(null);
    await load();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold sm:text-5xl">Manage events</h1>
          <p className="mt-2 text-ink-soft">Upcoming events, soonest first.</p>
        </div>
        <button type="button" onClick={() => setEditing("new")} className="rounded-lg bg-ink px-5 py-2.5 font-semibold text-white hover:bg-ink/90">
          New event
        </button>
      </div>

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <div className="overflow-x-auto rounded-2xl bg-stock">
        <table className="w-full min-w-[760px] text-left">
          <thead className="border-b border-line text-sm text-ink-soft">
            <tr>
              <th className="px-4 py-3 font-semibold">Event</th>
              <th className="px-4 py-3 font-semibold">When</th>
              <th className="px-4 py-3 text-right font-semibold">Price</th>
              <th className="px-4 py-3 text-right font-semibold">Seats</th>
              <th className="px-4 py-3 font-semibold">Add seats</th>
              <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <p className="font-semibold">{event.name}</p>
                  <p className={`text-sm font-medium ${CATEGORY_TEXT[event.category]}`}>{event.code}</p>
                </td>
                <td className="px-4 py-3 text-sm">{formatDateTime(event.starts_at)}</td>
                <td className="px-4 py-3 text-right">{formatPrice(event.price)}</td>
                <td className="px-4 py-3 text-right font-display font-bold">{event.seats_available}</td>
                <td className="px-4 py-3">
                  <AddSeats event={event} onAdd={(seats) => run(() => api.addSeats(event.id, seats), `Added ${seats} seats to ${event.name}`)} />
                </td>
                <td className="px-4 py-3">
                  {deleting === event.id ? (
                    <div className="flex justify-end gap-2">
                      <button type="button" className="rounded-lg bg-danger px-3 py-1.5 font-semibold text-white"
                        onClick={() => { setDeleting(null); void run(() => api.deleteEvent(event.id), `Deleted ${event.name}`); }}>
                        Yes, delete
                      </button>
                      <button type="button" className="rounded-lg px-3 py-1.5 font-semibold hover:bg-paper" onClick={() => setDeleting(null)}>Keep</button>
                    </div>
                  ) : (
                    <div className="flex justify-end gap-2">
                      <button type="button" aria-label={`Edit ${event.name}`} onClick={() => setEditing(event)}
                        className="rounded-lg border border-line px-3 py-1.5 font-semibold hover:bg-paper">Edit</button>
                      <button type="button" aria-label={`Delete ${event.name}`} onClick={() => setDeleting(event.id)}
                        className="rounded-lg border border-line px-3 py-1.5 font-semibold hover:border-danger hover:text-danger">Delete</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {events.length === 0 && <p className="p-8 text-center text-ink-soft">No upcoming events. Create the first one.</p>}
      </div>

      {editing && <EventForm event={editing === "new" ? undefined : editing} onSave={save} onClose={() => setEditing(null)} />}
    </div>
  );
}
