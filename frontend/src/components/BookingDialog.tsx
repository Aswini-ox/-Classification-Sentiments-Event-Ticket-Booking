import { useState } from "react";
import { formatDateTime, formatPrice } from "../lib/rules";
import type { EventItem } from "../lib/types";
import { Modal } from "./Modal";

interface Props {
  event: EventItem;
  onConfirm: (tickets: number) => Promise<void>;
  onClose: () => void;
}

/** Why a typed ticket count is not acceptable, or null when it is. */
function quantityError(raw: string, seats: number): string | null {
  const value = Number(raw);
  if (raw.trim() === "" || Number.isNaN(value)) return "Choose at least 1 ticket";
  if (!Number.isInteger(value)) return "Tickets must be a whole number";
  if (value < 1) return "Choose at least 1 ticket";
  if (value > seats) return `Only ${seats} seats available`;
  return null;
}

export function BookingDialog({ event, onConfirm, onClose }: Props) {
  const [raw, setRaw] = useState("1");
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const seats = event.seats_available;
  const validationError = quantityError(raw, seats);
  const tickets = validationError ? 0 : Number(raw);
  const error = validationError ?? serverError;

  const change = (next: string) => {
    setRaw(next);
    setServerError(null);
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm(tickets);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Booking failed");
      setBusy(false);
    }
  };

  const stepButton = "size-11 rounded-lg border border-line text-xl font-bold hover:bg-paper disabled:opacity-40";

  return (
    <Modal title={event.name} onClose={onClose}>
      <p className="text-ink-soft">
        {event.venue}, {formatDateTime(event.starts_at)}
      </p>
      <p className="mt-1 text-sm text-ink-soft">
        {formatPrice(event.price)} per ticket, {seats} seats available
      </p>

      <div className="mt-6 flex items-center gap-3">
        <button type="button" className={stepButton} aria-label="Remove a ticket"
          disabled={busy || tickets <= 1} onClick={() => change(String(tickets - 1))}>
          −
        </button>
        <label className="sr-only" htmlFor="ticket-count">Tickets</label>
        <input
          id="ticket-count"
          type="number"
          min={1}
          max={seats}
          step={1}
          value={raw}
          onChange={(e) => change(e.target.value)}
          aria-invalid={validationError !== null}
          className="h-11 w-20 rounded-lg border border-line text-center font-display text-xl font-bold"
        />
        <button type="button" className={stepButton} aria-label="Add a ticket"
          disabled={busy || validationError !== null || tickets >= seats} onClick={() => change(String(tickets + 1))}>
          +
        </button>
        <p className="ml-auto text-right">
          <span className="block text-sm text-ink-soft">Total</span>
          <span data-testid="total" className="font-display text-2xl font-bold">
            {formatPrice(tickets * event.price)}
          </span>
        </p>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-sm font-medium text-danger">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 font-semibold hover:bg-paper">
          Not now
        </button>
        <button
          type="button"
          onClick={confirm}
          disabled={busy || validationError !== null}
          className="rounded-lg bg-ink px-5 py-2.5 font-semibold text-white hover:bg-ink/90 disabled:opacity-40"
        >
          {validationError ? "Confirm" : `Confirm ${tickets} ticket${tickets === 1 ? "" : "s"}`}
        </button>
      </div>
    </Modal>
  );
}
