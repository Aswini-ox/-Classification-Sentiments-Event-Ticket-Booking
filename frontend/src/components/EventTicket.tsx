import { bookingBlocker, categoryLabel, formatPrice, stubDate } from "../lib/rules";
import type { EventItem } from "../lib/types";
import { CATEGORY_TEXT, STUB_BG } from "./categoryStyles";

const LOW_STOCK = 5;

interface Props {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

/** An event drawn as a paper ticket: details on the left, a tear-off stub on the right. */
export function EventTicket({ event, onBook }: Props) {
  const blocker = bookingBlocker(event);
  const date = stubDate(event.starts_at);
  const seats = event.seats_available;

  return (
    <article className="flex min-h-48 drop-shadow-[0_1px_0_var(--color-line)]">
      <div className="flex flex-1 flex-col gap-3 rounded-l-xl bg-stock p-5 sm:p-6">
        <p className="flex items-center gap-3 text-sm">
          <span className={`font-semibold ${CATEGORY_TEXT[event.category]}`}>{categoryLabel(event.category)}</span>
          <span className="rounded border border-line px-1.5 py-0.5 font-display text-xs text-ink-soft">
            {event.code}
          </span>
        </p>
        <h3 className="text-2xl leading-tight font-bold text-balance">{event.name}</h3>
        <p className="text-ink-soft">{event.venue}</p>
        {event.description && <p className="line-clamp-2 text-sm text-ink-soft">{event.description}</p>}
        <p className={`mt-auto text-sm font-medium ${seats > 0 && seats <= LOW_STOCK ? "text-danger" : "text-ink-soft"}`}>
          {seats === 0 ? "No seats left" : seats <= LOW_STOCK ? `Only ${seats} left` : `${seats} seats left`}
        </p>
      </div>

      {/* Perforation: a dashed tear line with a half-circle notch at each end. */}
      <div aria-hidden className="relative w-0 border-l-2 border-dashed border-line">
        <span className="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-paper" />
        <span className="absolute -bottom-2.5 -left-2.5 size-5 rounded-full bg-paper" />
      </div>

      <div className={`flex w-32 flex-col items-center justify-between rounded-r-xl p-4 text-white sm:w-36 ${STUB_BG[event.category]}`}>
        <div className="text-center leading-none">
          <p className="font-display text-5xl font-extrabold">{date.day}</p>
          <p className="font-display text-lg font-semibold">{date.month}</p>
          <p className="mt-1 text-xs opacity-90">
            {date.weekday} {date.time}
          </p>
        </div>
        <p className="font-display text-lg font-bold">{formatPrice(event.price)}</p>
        <button
          type="button"
          disabled={blocker !== null}
          onClick={() => onBook(event)}
          aria-label={blocker ? `${event.name}: ${blocker.toLowerCase()}` : `Book tickets for ${event.name}`}
          className="w-full rounded-lg bg-white px-3 py-2 font-semibold text-ink transition hover:bg-paper disabled:cursor-not-allowed disabled:bg-white/25 disabled:text-white"
        >
          {blocker ?? "Book"}
        </button>
      </div>
    </article>
  );
}
