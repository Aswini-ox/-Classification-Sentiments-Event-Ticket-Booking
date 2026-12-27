import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeEvent } from "../test/fixtures";
import { EventTicket } from "./EventTicket";

describe("EventTicket", () => {
  it("shows the event details on the ticket", () => {
    render(<EventTicket event={makeEvent()} onBook={() => {}} />);

    expect(screen.getByRole("heading", { name: "Rock Night Live" })).toBeInTheDocument();
    expect(screen.getByText("Arena Hall, Bengaluru")).toBeInTheDocument();
    expect(screen.getByText("ROCK-NIGHT")).toBeInTheDocument();
    expect(screen.getByText("Concert")).toBeInTheDocument();
    expect(screen.getByText("₹1,499")).toBeInTheDocument();
    expect(screen.getByText("20")).toBeInTheDocument();
    expect(screen.getByText("Mar")).toBeInTheDocument();
    expect(screen.getByText("250 seats left")).toBeInTheDocument();
  });

  it("calls onBook with the event when Book is pressed", async () => {
    const onBook = vi.fn();
    const event = makeEvent();
    render(<EventTicket event={event} onBook={onBook} />);

    await userEvent.click(screen.getByRole("button", { name: "Book tickets for Rock Night Live" }));

    expect(onBook).toHaveBeenCalledWith(event);
  });

  it("warns when only a few seats remain", () => {
    render(<EventTicket event={makeEvent({ seats_available: 2 })} onBook={() => {}} />);

    expect(screen.getByText("Only 2 left")).toBeInTheDocument();
  });

  it("disables Book when the event is sold out", () => {
    render(<EventTicket event={makeEvent({ seats_available: 0 })} onBook={() => {}} />);

    const button = screen.getByRole("button", { name: /Rock Night Live/ });
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Sold out");
  });

  it("disables Book when the event has started", () => {
    render(<EventTicket event={makeEvent({ starts_at: "2001-01-01T10:00:00Z" })} onBook={() => {}} />);

    const button = screen.getByRole("button", { name: /Rock Night Live/ });
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Started");
  });
});
