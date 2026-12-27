import { render } from "@testing-library/react";
import { AppRoutes } from "../App";
import { MemoryRouter } from "react-router";
import { AuthProvider } from "../auth/AuthContext";
import type { User } from "../lib/types";
import { saveSession } from "../auth/session";

export const ALICE: User = { id: 2, name: "Alice", email: "alice@example.com", role: "user" };
export const ADMIN: User = { id: 1, name: "Administrator", email: "admin@example.com", role: "admin" };

/** Render the whole app at a URL, optionally already signed in as `user`. */
export function renderApp(path: string, user?: User) {
  if (user) saveSession("test-token", user);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}
