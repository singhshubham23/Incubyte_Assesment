import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EventCard } from "./EventCard";

const makeEvent = (overrides: Record<string, unknown> = {}) => ({
  id: 17,
  eventCode: "GATH-017",
  name: "Garden City Sessions",
  venue: "The Glasshouse",
  category: "concert",
  startsAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPrice: 1250,
  seatsAvailable: 12,
  ...overrides,
});

describe("EventCard", () => {
  it("disables booking for sold-out and already-started events", () => {
    const onBook = vi.fn();
    const { rerender } = render(<EventCard event={makeEvent({ seatsAvailable: 0 })} onBook={onBook} />);

    expect(screen.getByRole("button", { name: /sold out/i })).toBeDisabled();
    rerender(
      <EventCard
        event={makeEvent({ startsAt: new Date(Date.now() - 60_000).toISOString() })}
        onBook={onBook}
      />,
    );
    expect(screen.getByRole("button", { name: /event started/i })).toBeDisabled();
  });

  it("lets a user choose a quantity and submits it with the event", () => {
    const onBook = vi.fn();
    render(<EventCard event={makeEvent()} onBook={onBook} />);

    fireEvent.change(screen.getByRole("spinbutton", { name: /tickets for garden city sessions/i }), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: /book tickets/i }));

    expect(onBook).toHaveBeenCalledWith(17, 3);
  });
});
