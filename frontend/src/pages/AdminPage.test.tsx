import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "../lib/api";
import { makeEvent } from "../test/fixtures";
import { ADMIN, renderApp } from "../test/renderApp";

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, api: Object.fromEntries(Object.keys(actual.api).map((k) => [k, vi.fn()])) };
});
const mocked = vi.mocked(api);
const ROCK = makeEvent({ id: 1, name: "Rock Night Live", seats_available: 10 });

beforeEach(() => {
  vi.resetAllMocks();
  mocked.listEvents.mockResolvedValue([ROCK]);
});

describe("admin page", () => {
  it("creates an event and shows the duplicate-code error from the API", async () => {
    mocked.createEvent.mockRejectedValue(new ApiError(409, "Event code 'ROCK-NIGHT' already exists"));
    renderApp("/admin", ADMIN);

    await userEvent.click(await screen.findByRole("button", { name: "New event" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Event code"), "rock-night");
    await userEvent.type(within(dialog).getByLabelText("Name"), "Rock Again");
    await userEvent.type(within(dialog).getByLabelText("Venue"), "Arena");
    await userEvent.type(within(dialog).getByLabelText("Date and time"), "2099-05-01T19:30");
    await userEvent.type(within(dialog).getByLabelText("Ticket price (₹)"), "999");
    await userEvent.type(within(dialog).getByLabelText("Seats available"), "50");
    await userEvent.click(within(dialog).getByRole("button", { name: "Create event" }));

    expect(mocked.createEvent).toHaveBeenCalledWith(expect.objectContaining({ code: "rock-night", price: 999, seats_available: 50 }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Event code 'ROCK-NIGHT' already exists");
  });

  it("adds seats to an event", async () => {
    mocked.addSeats.mockResolvedValue({ ...ROCK, seats_available: 60 });
    renderApp("/admin", ADMIN);

    await userEvent.type(await screen.findByLabelText("Seats to add to Rock Night Live"), "50");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(mocked.addSeats).toHaveBeenCalledWith(1, 50);
    expect(await screen.findByRole("status")).toHaveTextContent("Added 50 seats to Rock Night Live");
  });

  it("deletes an event after confirmation", async () => {
    mocked.deleteEvent.mockResolvedValue(undefined);
    renderApp("/admin", ADMIN);

    await userEvent.click(await screen.findByRole("button", { name: "Delete Rock Night Live" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));

    expect(mocked.deleteEvent).toHaveBeenCalledWith(1);
  });
});
