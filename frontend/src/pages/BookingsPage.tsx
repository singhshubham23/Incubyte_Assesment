import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import type { Booking } from "../types";

type Props = { token: string };
type BookingResponse = { bookings: Booking[] };

function displayDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function money(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

export function BookingsPage({ token }: Props) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadBookings = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<BookingResponse>("/api/bookings/me", { token });
      setBookings(result.bookings);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load your bookings.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function cancel(bookingId: number) {
    setNotice("");
    setError("");
    try {
      await apiRequest(`/api/bookings/${bookingId}/cancel`, { method: "POST", token });
      setNotice("Booking cancelled. Your seats are back in the pool.");
      await loadBookings();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not cancel this booking.");
    }
  }

  return (
    <div className="page-content">
      <section className="page-heading">
        <p className="eyebrow">YOUR GOOD PLANS</p>
        <h1>My bookings</h1>
        <p>All the moments you have circled on the calendar.</p>
      </section>
      {notice && <p className="notice notice--success" role="status">{notice}</p>}
      {error && <p className="notice notice--error" role="alert">{error}</p>}
      {loading ? (
        <p className="empty-state" role="status">Loading your plans…</p>
      ) : bookings.length === 0 ? (
        <div className="empty-state">
          <span aria-hidden="true">✳</span>
          <h2>Your calendar is ready.</h2>
          <p>When you book something lovely, you will find it here.</p>
        </div>
      ) : (
        <div className="booking-list">
          {bookings.map((booking) => {
            const canCancel =
              booking.status === "confirmed" && new Date(booking.event.startsAt).getTime() > Date.now();
            return (
              <article className="booking-card" key={booking.id}>
                <div className="booking-card__date">
                  <span>{new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(new Date(booking.event.startsAt))}</span>
                  <span aria-hidden="true">✳</span>
                </div>
                <div className="booking-card__details">
                  <div className="booking-card__topline">
                    <span className={`status-pill status-pill--${booking.status}`}>{booking.status}</span>
                    <span className="event-code">{booking.event.eventCode}</span>
                  </div>
                  <h2>{booking.event.name}</h2>
                  <p>{booking.event.venue} <span aria-hidden="true">·</span> {displayDate(booking.event.startsAt)}</p>
                  <p>{booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"} <span aria-hidden="true">·</span> {money(booking.totalPrice)}</p>
                </div>
                {canCancel && (
                  <button
                    type="button"
                    className="button button--outline"
                    aria-label={`Cancel booking ${booking.id}`}
                    onClick={() => void cancel(booking.id)}
                  >
                    Cancel booking
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
