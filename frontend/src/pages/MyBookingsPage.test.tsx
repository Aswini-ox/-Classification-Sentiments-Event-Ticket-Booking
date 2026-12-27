import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "../lib/api";
import { makeBooking } from "../test/fixtures";
import { ALICE, renderApp } from "../test/renderApp";

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, api: Object.fromEntries(Object.keys(actual.api).map((k) => [k, vi.fn()])) };
});
const mocked = vi.mocked(api);

const UPCOMING = makeBooking({ id: 1, tickets: 2, total_price: 2998 });
const CANCELLED = makeBooking({ id: 2, status: "cancelled", cancelled_at: "2099-03-02T10:00:00Z" });
const PAST = makeBooking({
  id: 3,
  event: { ...makeBooking().event, name: "Last Year's Gala", starts_at: "2001-01-01T10:00:00Z" },
});

beforeEach(() => {
  vi.resetAllMocks();
  mocked.myBookings.mockResolvedValue([UPCOMING, CANCELLED, PAST]);
});

describe("my bookings page", () => {
  it("lists bookings with tickets, total and status", async () => {
    renderApp("/bookings", ALICE);

    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("2 tickets");
    expect(items[0]).toHaveTextContent("₹2,998");
    expect(items[1]).toHaveTextContent("Cancelled");
  });

  it("offers Cancel only on bookings that can still be cancelled", async () => {
    renderApp("/bookings", ALICE);
    await screen.findAllByRole("listitem");

    expect(screen.getAllByRole("button", { name: /^Cancel booking/ })).toHaveLength(1);
  });

  it("cancels after confirmation and marks the booking cancelled", async () => {
    mocked.cancelBooking.mockResolvedValue({ ...UPCOMING, status: "cancelled", cancelled_at: "2099-03-05T10:00:00Z" });
    renderApp("/bookings", ALICE);

    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking for Rock Night Live" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, cancel 2 tickets" }));

    expect(mocked.cancelBooking).toHaveBeenCalledWith(1);
    expect(await screen.findByRole("status")).toHaveTextContent("Booking cancelled. 2 tickets released.");
    expect(screen.queryAllByRole("button", { name: /^Cancel booking/ })).toHaveLength(0);
  });

  it("shows the server's reason if cancelling fails", async () => {
    mocked.cancelBooking.mockRejectedValue(new ApiError(400, "Cannot cancel after the event has started"));
    renderApp("/bookings", ALICE);

    await userEvent.click(await screen.findByRole("button", { name: "Cancel booking for Rock Night Live" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, cancel 2 tickets" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot cancel after the event has started");
  });

  it("invites the user to browse when there are no bookings", async () => {
    mocked.myBookings.mockResolvedValue([]);
    renderApp("/bookings", ALICE);

    expect(await screen.findByText("You haven't booked anything yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse events" })).toHaveAttribute("href", "/events");
  });
});
