import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../lib/api";
import { makeBooking, makeEvent } from "../test/fixtures";
import { ALICE, renderApp } from "../test/renderApp";

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, api: Object.fromEntries(Object.keys(actual.api).map((k) => [k, vi.fn()])) };
});
const mocked = vi.mocked(api);

const ROCK = makeEvent({ id: 1, name: "Rock Night Live", seats_available: 10, price: 500 });
const HAMLET = makeEvent({ id: 2, code: "HAMLET", name: "Hamlet", category: "theatre", seats_available: 0 });

beforeEach(() => {
  vi.resetAllMocks();
  mocked.listEvents.mockResolvedValue([ROCK, HAMLET]);
  mocked.searchEvents.mockResolvedValue([HAMLET]);
});

describe("events page", () => {
  it("lists upcoming events as tickets", async () => {
    renderApp("/events", ALICE);

    expect(await screen.findByRole("heading", { name: "Rock Night Live" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Hamlet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hamlet: sold out" })).toBeDisabled();
  });

  it("searches with the chosen filters", async () => {
    renderApp("/events", ALICE);
    await screen.findByRole("heading", { name: "Rock Night Live" });

    await userEvent.type(screen.getByLabelText("Event name"), "ham");
    await userEvent.click(screen.getByRole("radio", { name: "Theatre" }));
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(mocked.searchEvents).toHaveBeenLastCalledWith(expect.objectContaining({ name: "ham", category: "theatre" }));
    expect(await screen.findByText("1 event")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Rock Night Live" })).not.toBeInTheDocument();
  });

  it("explains when nothing matches", async () => {
    mocked.searchEvents.mockResolvedValue([]);
    renderApp("/events", ALICE);
    await screen.findByRole("heading", { name: "Rock Night Live" });

    await userEvent.type(screen.getByLabelText("Event name"), "zzz");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByText("No events match these filters.")).toBeInTheDocument();
  });

  it("books tickets, confirms, and refreshes seat counts", async () => {
    mocked.book.mockResolvedValue(makeBooking({ tickets: 2 }));
    renderApp("/events", ALICE);

    await userEvent.click(await screen.findByRole("button", { name: "Book tickets for Rock Night Live" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add a ticket" }));
    mocked.listEvents.mockResolvedValue([{ ...ROCK, seats_available: 8 }, HAMLET]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Confirm 2 tickets" }));

    expect(mocked.book).toHaveBeenCalledWith(1, 2);
    expect(await screen.findByRole("status")).toHaveTextContent("Booked 2 tickets for Rock Night Live");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByText("8 seats left")).toBeInTheDocument();
  });
});
