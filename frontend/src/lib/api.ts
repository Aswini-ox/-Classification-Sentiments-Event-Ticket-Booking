/** Thin typed wrapper around fetch for the booking API. */

import type { Booking, EventInput, EventItem, LoginResult, SearchFilters, User } from "./types";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const TOKEN_KEY = "turnstile.token";
const expireListeners = new Set<() => void>();

/** Where the JWT lives between page loads, plus a hook for "session expired". */
export const tokenStore = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
  onExpire(listener: () => void): () => void {
    expireListeners.add(listener);
    return () => expireListeners.delete(listener);
  },
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = tokenStore.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body) headers.set("Content-Type", "application/json");

  const response = await fetch(path, { ...init, headers });

  if (response.status === 401 && token) {
    tokenStore.clear();
    expireListeners.forEach((listener) => listener());
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = typeof body?.detail === "string" ? body.detail : `Something went wrong (${response.status})`;
    throw new ApiError(response.status, detail);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

function toQuery(filters: SearchFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export const api = {
  register: (name: string, email: string, password: string) =>
    post<User>("/api/auth/register", { name, email, password }),
  login: (email: string, password: string) => post<LoginResult>("/api/auth/login", { email, password }),

  listEvents: () => request<EventItem[]>("/api/events"),
  searchEvents: (filters: SearchFilters) => request<EventItem[]>(`/api/events/search${toQuery(filters)}`),
  createEvent: (event: EventInput) => post<EventItem>("/api/events", event),
  updateEvent: (id: number, changes: Partial<EventInput>) =>
    request<EventItem>(`/api/events/${id}`, { method: "PUT", body: JSON.stringify(changes) }),
  deleteEvent: (id: number) => request<void>(`/api/events/${id}`, { method: "DELETE" }),
  addSeats: (id: number, seats: number) => post<EventItem>(`/api/events/${id}/add-seats`, { seats }),

  book: (eventId: number, tickets: number) => post<Booking>(`/api/events/${eventId}/book`, { tickets }),
  myBookings: () => request<Booking[]>("/api/bookings/me"),
  cancelBooking: (id: number) => post<Booking>(`/api/bookings/${id}/cancel`),
};
