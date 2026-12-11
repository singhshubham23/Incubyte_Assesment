import { useState } from "react";
import type { EventItem } from "../types";

type Props = {
  event: EventItem;
  onBook: (eventId: number, tickets: number) => void | Promise<void>;
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function EventCard({ event, onBook }: Props) {
  const [tickets, setTickets] = useState(1);
  const startsAt = new Date(event.startsAt);
  const started = startsAt.getTime() <= Date.now();
  const soldOut = event.seatsAvailable <= 0;
  const date = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(startsAt);

  const label = started ? "Event started" : soldOut ? "Sold out" : "Book tickets";

  return (
    <article className="event-card">
      <div className="event-card__topline">
        <span className="event-category">{event.category}</span>
        <span className="event-code">{event.eventCode}</span>
      </div>
      <h2>{event.name}</h2>
      <p className="event-card__venue">{event.venue}</p>
      <p className="event-card__date">{date}</p>
      <div className="event-card__footer">
        <div>
          <strong>{currency.format(event.ticketPrice)}</strong>
          <span className="event-card__availability">
            {soldOut ? "No seats left" : `${event.seatsAvailable} seats left`}
          </span>
        </div>
        <div className="event-card__booking">
          <label className="sr-only" htmlFor={`tickets-${event.id}`}>
            Tickets for {event.name}
          </label>
          <input
            id={`tickets-${event.id}`}
            aria-label={`Tickets for ${event.name}`}
            type="number"
            min="1"
            max={event.seatsAvailable}
            value={tickets}
            disabled={started || soldOut}
            onChange={(change) => setTickets(Number(change.target.value))}
          />
          <button
            type="button"
            className="button button--primary"
            disabled={started || soldOut || !Number.isSafeInteger(tickets) || tickets < 1 || tickets > event.seatsAvailable}
            onClick={() => void onBook(event.id, tickets)}
          >
            {label}
          </button>
        </div>
      </div>
    </article>
  );
}
