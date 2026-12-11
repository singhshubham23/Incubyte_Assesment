import { useCallback, useEffect, useState } from "react";
import { EventCard } from "../components/EventCard";
import { EventFilters, type EventFiltersValue } from "../components/EventFilters";
import { apiRequest } from "../services/api";
import type { EventItem } from "../types";

type Props = { token: string };
type EventResponse = { events: EventItem[] };

export function Dashboard({ token }: Props) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventFiltersValue>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const searchEvents = useCallback(async (nextFilters: EventFiltersValue) => {
    setLoading(true);
    setError("");
    setFilters(nextFilters);
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(nextFilters)) {
      if (value) query.set(key, value);
    }
    const queryString = query.toString();
    const path = queryString ? `/api/events/search?${queryString}` : "/api/events";
    try {
      const result = await apiRequest<EventResponse>(path, { token });
      setEvents(result.events);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load events.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void searchEvents({});
  }, [searchEvents]);

  async function bookEvent(eventId: number, tickets: number) {
    setNotice("");
    setError("");
    try {
      await apiRequest(`/api/events/${eventId}/book`, {
        method: "POST",
        token,
        body: { tickets },
      });
      setNotice("You're booked. See you there!");
      await searchEvents(filters);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The booking could not be completed.");
    }
  }

  return (
    <div className="page-content">
      <section className="page-hero">
        <div>
          <p className="eyebrow">A LITTLE SOMETHING TO LOOK FORWARD TO</p>
          <h1>Find your next<br /><em>good moment.</em></h1>
          <p className="page-hero__copy">Live music, new ideas, familiar faces. Your next story starts here.</p>
        </div>
        <div className="hero-stamp" aria-hidden="true">
          <span>MAKE</span><strong>ROOM</strong><span>FOR JOY</span>
          <i>✳</i>
        </div>
      </section>

      <section className="events-section" aria-labelledby="events-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">THE GOOD STUFF</p>
            <h2 id="events-heading">Coming up</h2>
          </div>
          <span className="result-count">{events.length} {events.length === 1 ? "event" : "events"}</span>
        </div>

        <EventFilters onSearch={(next) => void searchEvents(next)} />
        {notice && <p className="notice notice--success" role="status">{notice}</p>}
        {error && <p className="notice notice--error" role="alert">{error}</p>}
        {loading ? (
          <p className="empty-state" role="status">Finding the good stuff…</p>
        ) : events.length > 0 ? (
          <div className="event-grid">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={bookEvent} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span aria-hidden="true">✳</span>
            <h3>No plans found (yet).</h3>
            <p>Try a different search or clear the filters to see every upcoming event.</p>
            <button type="button" className="button button--quiet" onClick={() => void searchEvents({})}>
              Show all events
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
