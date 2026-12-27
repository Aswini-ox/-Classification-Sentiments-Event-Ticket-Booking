import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeEvent } from "../test/fixtures";
import { BookingDialog } from "./BookingDialog";

function setup(seats = 5, onConfirm = vi.fn().mockResolvedValue(undefined)) {
  const onClose = vi.fn();
  render(
    <BookingDialog event={makeEvent({ price: 500, seats_available: seats })} onConfirm={onConfirm} onClose={onClose} />,
  );
  return { onConfirm, onClose, quantity: screen.getByLabelText("Tickets") as HTMLInputElement };
}

describe("BookingDialog", () => {
  it("starts at one ticket with the matching total", () => {
    const { quantity } = setup();

    expect(quantity).toHaveValue(1);
    expect(screen.getByTestId("total")).toHaveTextContent("₹500");
  });

  it("updates the total as tickets are added", async () => {
    setup();

    await userEvent.click(screen.getByRole("button", { name: "Add a ticket" }));
    await userEvent.click(screen.getByRole("button", { name: "Add a ticket" }));

    expect(screen.getByTestId("total")).toHaveTextContent("₹1,500");
  });

  it("cannot go below one or above the seats available", async () => {
    setup(2);

    expect(screen.getByRole("button", { name: "Remove a ticket" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Add a ticket" }));
    expect(screen.getByRole("button", { name: "Add a ticket" })).toBeDisabled();
  });

  it.each([
    ["0", "Choose at least 1 ticket"],
    ["1.5", "Tickets must be a whole number"],
    ["9", "Only 5 seats available"],
  ])("rejects a typed quantity of %s", async (typed, message) => {
    const { quantity, onConfirm } = setup();

    await userEvent.clear(quantity);
    await userEvent.type(quantity, typed);

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("button", { name: /Confirm/ })).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("confirms the chosen number of tickets", async () => {
    const { onConfirm } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Add a ticket" }));

    await userEvent.click(screen.getByRole("button", { name: "Confirm 2 tickets" }));

    expect(onConfirm).toHaveBeenCalledWith(2);
  });

  it("shows the server's reason when booking fails", async () => {
    setup(5, vi.fn().mockRejectedValue(new Error("Only 1 seats available")));

    await userEvent.click(screen.getByRole("button", { name: "Confirm 1 ticket" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only 1 seats available");
  });

  it("closes on Cancel", async () => {
    const { onClose } = setup();

    await userEvent.click(screen.getByRole("button", { name: "Not now" }));

    expect(onClose).toHaveBeenCalled();
  });
});
