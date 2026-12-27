import { type FormEvent, useState } from "react";
import { categoryLabel } from "../lib/rules";
import { CATEGORIES, type Category, type EventInput, type EventItem } from "../lib/types";
import { Modal } from "./Modal";
import { Notice } from "./Notice";

interface Props {
  event?: EventItem;
  onSave: (input: EventInput) => Promise<void>;
  onClose: () => void;
}

/** ISO timestamp -> value for <input type="datetime-local"> in the viewer's time zone. */
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

const input = "w-full rounded-lg border border-line bg-white px-3 py-2";

/** Create or edit an event. Leaves rule enforcement (unique code etc.) to the API and shows its message. */
export function EventForm({ event, onSave, onClose }: Props) {
  const [form, setForm] = useState({
    code: event?.code ?? "",
    name: event?.name ?? "",
    venue: event?.venue ?? "",
    category: (event?.category ?? "concert") as Category,
    starts_at: event ? toLocalInput(event.starts_at) : "",
    price: event ? String(event.price) : "",
    seats_available: event ? String(event.seats_available) : "",
    description: event?.description ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSave({
        ...form,
        starts_at: new Date(form.starts_at).toISOString(),
        price: Number(form.price),
        seats_available: Number(form.seats_available),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the event");
      setBusy(false);
    }
  };

  return (
    <Modal title={event ? `Edit ${event.name}` : "New event"} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="mb-1 block text-sm font-semibold">Event code</span>
          <input className={input} required value={form.code} onChange={(e) => set("code")(e.target.value)} placeholder="ROCK-NIGHT" />
        </label>
        <label>
          <span className="mb-1 block text-sm font-semibold">Category</span>
          <select className={input} value={form.category} onChange={(e) => set("category")(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
          </select>
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold">Name</span>
          <input className={input} required value={form.name} onChange={(e) => set("name")(e.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold">Venue</span>
          <input className={input} required value={form.venue} onChange={(e) => set("venue")(e.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold">Date and time</span>
          <input className={input} type="datetime-local" required value={form.starts_at} onChange={(e) => set("starts_at")(e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-sm font-semibold">Ticket price (₹)</span>
          <input className={input} type="number" min={0} step="0.01" required value={form.price} onChange={(e) => set("price")(e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-sm font-semibold">Seats available</span>
          <input className={input} type="number" min={0} step={1} required value={form.seats_available} onChange={(e) => set("seats_available")(e.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold">Description</span>
          <textarea className={input} rows={3} value={form.description} onChange={(e) => set("description")(e.target.value)} />
        </label>
        {error && <div className="sm:col-span-2"><Notice tone="error">{error}</Notice></div>}
        <div className="flex justify-end gap-3 sm:col-span-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 font-semibold hover:bg-paper">Discard</button>
          <button type="submit" disabled={busy} className="rounded-lg bg-ink px-5 py-2.5 font-semibold text-white hover:bg-ink/90 disabled:opacity-50">
            {event ? "Save changes" : "Create event"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
