import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, tokenStore } from "../lib/api";
import { ADMIN, ALICE, renderApp } from "../test/renderApp";

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, api: Object.fromEntries(Object.keys(actual.api).map((k) => [k, vi.fn()])) };
});
const mocked = vi.mocked(api);

beforeEach(() => {
  vi.resetAllMocks();
  mocked.listEvents.mockResolvedValue([]);
  mocked.searchEvents.mockResolvedValue([]);
  mocked.myBookings.mockResolvedValue([]);
});

describe("routing guards", () => {
  it("sends signed-out visitors to the login page", async () => {
    renderApp("/events");

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  it("keeps regular users out of the admin area", async () => {
    renderApp("/admin", ALICE);

    expect(await screen.findByRole("heading", { name: "What's on" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Manage events" })).not.toBeInTheDocument();
  });

  it("shows the admin link to admins", async () => {
    renderApp("/events", ADMIN);

    expect(await screen.findByRole("link", { name: "Manage events" })).toBeInTheDocument();
  });
});

describe("login", () => {
  it("signs in, stores the token and opens the events page", async () => {
    mocked.login.mockResolvedValue({ access_token: "jwt-123", token_type: "bearer", user: ALICE });
    renderApp("/login");

    await userEvent.type(screen.getByLabelText("Email"), "alice@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "secret123");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "What's on" })).toBeInTheDocument();
    expect(mocked.login).toHaveBeenCalledWith("alice@example.com", "secret123");
    expect(tokenStore.get()).toBe("jwt-123");
    expect(screen.getByText("Alice")).toBeInTheDocument();
  });

  it("shows the server's message when sign-in fails", async () => {
    mocked.login.mockRejectedValue(new ApiError(401, "Invalid email or password"));
    renderApp("/login");

    await userEvent.type(screen.getByLabelText("Email"), "alice@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-pass");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });

  it("signs out", async () => {
    renderApp("/events", ALICE);

    await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });
});

describe("registration", () => {
  it("creates the account then signs straight in", async () => {
    mocked.register.mockResolvedValue(ALICE);
    mocked.login.mockResolvedValue({ access_token: "jwt-123", token_type: "bearer", user: ALICE });
    renderApp("/register");

    await userEvent.type(screen.getByLabelText("Name"), "Alice");
    await userEvent.type(screen.getByLabelText("Email"), "alice@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "secret123");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "What's on" })).toBeInTheDocument();
    expect(mocked.register).toHaveBeenCalledWith("Alice", "alice@example.com", "secret123");
  });

  it("asks for a password of at least 6 characters before calling the API", async () => {
    renderApp("/register");

    await userEvent.type(screen.getByLabelText("Name"), "Alice");
    await userEvent.type(screen.getByLabelText("Email"), "alice@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "123");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Password must be at least 6 characters");
    expect(mocked.register).not.toHaveBeenCalled();
  });

  it("shows a duplicate-email error from the server", async () => {
    mocked.register.mockRejectedValue(new ApiError(409, "Email is already registered"));
    renderApp("/register");

    await userEvent.type(screen.getByLabelText("Name"), "Alice");
    await userEvent.type(screen.getByLabelText("Email"), "alice@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "secret123");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email is already registered");
  });
});
