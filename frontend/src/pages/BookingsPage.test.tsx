import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BookingsPage } from "./BookingsPage";

const future = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
const past = new Date(Date.now() - 10 * 60 * 1000).toISOString();

const booking = (id: number, status: "confirmed" | "cancelled", startsAt: string) => ({
  id,
  userId: 1,
  eventId: id + 20,
  tickets: 2,
  totalPrice: 1000,
  bookedAt: new Date().toISOString(),
  status,
  event: {
    id: id + 20,
    eventCode: `GATH-${id}`,
    name: `Show ${id}`,
    venue: "The Hall",
    category: "concert",
    startsAt,
    ticketPrice: 500,
    seatsAvailable: 4,
  },
});

describe("BookingsPage", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          bookings: [
            booking(1, "confirmed", future),
            booking(2, "cancelled", future),
            booking(3, "confirmed", past),
          ],
        }),
      }),
    );
  });

  it("only offers cancellation for confirmed bookings before their event starts", async () => {
    render(<BookingsPage token="session-token" />);

    expect(await screen.findByText("Show 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel booking 1" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Cancel booking 2" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel booking 3" })).not.toBeInTheDocument();
  });

  it("cancels the booking and displays a success message", async () => {
    const fetchMock = vi.mocked(fetch);
    render(<BookingsPage token="session-token" />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel booking 1" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/bookings/1/cancel",
        expect.objectContaining({ method: "POST" }),
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(/booking cancelled/i);
  });
});
