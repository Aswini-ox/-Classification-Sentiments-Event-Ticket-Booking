/** Persists the signed-in user next to the JWT so a page reload keeps the session. */

import { tokenStore } from "../lib/api";
import type { User } from "../lib/types";

const USER_KEY = "turnstile.user";

export function saveSession(token: string, user: User): void {
  tokenStore.set(token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function loadSession(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw || !tokenStore.get()) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  tokenStore.clear();
  localStorage.removeItem(USER_KEY);
}
