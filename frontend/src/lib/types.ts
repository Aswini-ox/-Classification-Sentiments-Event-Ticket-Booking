/** Shapes returned by the API (see backend/app/schemas.py). */

export type Category = "concert" | "conference" | "sports" | "theatre";

export const CATEGORIES: Category[] = ["concert", "conference", "sports", "theatre"];

export type Role = "user" | "admin";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface EventItem {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: Category;
  starts_at: string;
  price: number;
  seats_available: number;
  description: string;
}

export type EventInput = Omit<EventItem, "id">;

export interface Booking {
  id: number;
  event_id: number;
  tickets: number;
  unit_price: number;
  total_price: number;
  status: "confirmed" | "cancelled";
  booked_at: string;
  cancelled_at: string | null;
  event: Pick<EventItem, "id" | "code" | "name" | "venue" | "category" | "starts_at">;
}

export interface SearchFilters {
  name?: string;
  venue?: string;
  category?: Category | "";
  date_from?: string;
  date_to?: string;
  min_price?: string;
  max_price?: string;
}

export interface LoginResult {
  access_token: string;
  token_type: string;
  user: User;
}
