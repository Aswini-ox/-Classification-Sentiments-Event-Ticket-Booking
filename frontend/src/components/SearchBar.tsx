import { type FormEvent, useState } from "react";
import { categoryLabel } from "../lib/rules";
import { CATEGORIES, type SearchFilters } from "../lib/types";

interface Props {
  onSearch: (filters: SearchFilters) => void;
  onClear: () => void;
}

const EMPTY: SearchFilters = { name: "", venue: "", category: "", date_from: "", date_to: "", min_price: "", max_price: "" };
const input = "w-full rounded-lg border border-line bg-white px-3 py-2";

/** Converts a <input type="date"> value to the start or end of that day in the viewer's time zone. */
function dayBoundary(day: string | undefined, end: boolean): string {
  if (!day) return "";
  return new Date(`${day}T${end ? "23:59:59" : "00:00:00"}`).toISOString();
}

export function SearchBar({ onSearch, onClear }: Props) {
  const [filters, setFilters] = useState<SearchFilters>(EMPTY);
  const set = (key: keyof SearchFilters) => (value: string) => setFilters((f) => ({ ...f, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch({
      ...filters,
      date_from: dayBoundary(filters.date_from, false),
      date_to: dayBoundary(filters.date_to, true),
    });
  };

  const clear = () => {
    setFilters(EMPTY);
    onClear();
  };

  return (
    <form role="search" onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-white/60 p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="mb-1 block text-sm font-semibold">Event name</span>
          <input className={input} value={filters.name} onChange={(e) => set("name")(e.target.value)} placeholder="Hamlet, PyConf…" />
        </label>
        <label>
          <span className="mb-1 block text-sm font-semibold">Venue</span>
          <input className={input} value={filters.venue} onChange={(e) => set("venue")(e.target.value)} placeholder="Arena Hall, Mumbai…" />
        </label>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Category</legend>
        <div className="flex flex-wrap gap-2">
          {(["", ...CATEGORIES] as const).map((category) => (
            <label key={category || "all"} className="cursor-pointer">
              <input type="radio" name="category" value={category} checked={filters.category === category}
                onChange={() => set("category")(category)} className="peer sr-only" />
              <span className="block rounded-full border border-line bg-white px-4 py-1.5 text-sm font-medium peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-ink">
                {category ? categoryLabel(category) : "All"}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <label>
          <span className="mb-1 block text-sm font-semibold">From</span>
          <input type="date" className={input} value={filters.date_from} onChange={(e) => set("date_from")(e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-sm font-semibold">To</span>
          <input type="date" className={input} value={filters.date_to} onChange={(e) => set("date_to")(e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-sm font-semibold">Min price (₹)</span>
          <input type="number" min={0} className={input} value={filters.min_price} onChange={(e) => set("min_price")(e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-sm font-semibold">Max price (₹)</span>
          <input type="number" min={0} className={input} value={filters.max_price} onChange={(e) => set("max_price")(e.target.value)} />
        </label>
      </div>

      <div className="flex gap-2">
        <button type="submit" className="rounded-lg bg-ink px-5 py-2.5 font-semibold text-white hover:bg-ink/90">Search</button>
        <button type="button" onClick={clear} className="rounded-lg px-4 py-2.5 font-semibold hover:bg-white">Clear</button>
      </div>
    </form>
  );
}
