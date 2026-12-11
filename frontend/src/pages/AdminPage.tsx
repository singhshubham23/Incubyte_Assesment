import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../services/api";
import type { EventItem } from "../types";

type Props = { token: string };
type EventResponse = { events: EventItem[] };
type SingleEventResponse = { event: EventItem };

const initialForm = {
  eventCode: "",
  name: "",
  venue: "",
  category: "concert",
  startsAt: "",
  ticketPrice: "",
  seatsAvailable: "",
};

function localInputDate(value: string) {
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function money(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function EventManagementCard({
  event,
  token,
  refresh,
  reportError,
}: {
  event: EventItem;
  token: string;
  refresh: () => Promise<void>;
  reportError: (message: string) => void;
}) {
  const [seats, setSeats] = useState("1");
  const [busy, setBusy] = useState(false);

  async function update(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    reportError("");
    const form = new FormData(eventForm.currentTarget);
    setBusy(true);
    try {
      await apiRequest<SingleEventResponse>(`/api/events/${event.id}`, {
        method: "PUT",
        token,
        body: {
          eventCode: String(form.get("eventCode")),
          name: String(form.get("name")),
          venue: String(form.get("venue")),
          category: String(form.get("category")),
          startsAt: new Date(String(form.get("startsAt"))).toISOString(),
          ticketPrice: Number(form.get("ticketPrice")),
        },
      });
      await refresh();
    } catch (reason) {
      reportError(reason instanceof Error ? reason.message : "Could not update event.");
    } finally {
      setBusy(false);
    }
  }

  async function addSeats(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    reportError("");
    setBusy(true);
    try {
      await apiRequest<SingleEventResponse>(`/api/events/${event.id}/add-seats`, {
        method: "POST",
        token,
        body: { seats: Number(seats) },
      });
      await refresh();
    } catch (reason) {
      reportError(reason instanceof Error ? reason.message : "Could not add seats.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete “${event.name}”?`)) return;
    reportError("");
    setBusy(true);
    try {
      await apiRequest(`/api/events/${event.id}`, { method: "DELETE", token });
      await refresh();
    } catch (reason) {
      reportError(reason instanceof Error ? reason.message : "Could not delete event.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="admin-event">
      <div className="admin-event__summary">
        <div>
          <span className="event-category">{event.category}</span>
          <h3>{event.name}</h3>
          <p>{event.venue} · {event.seatsAvailable} seats · {money(event.ticketPrice)}</p>
        </div>
        <button type="button" className="button button--danger-quiet" onClick={() => void remove()} disabled={busy}>
          Delete
        </button>
      </div>
      <form className="admin-event__form" onSubmit={(form) => void update(form)}>
        <label className="form-field"><span>Event code</span><input name="eventCode" required defaultValue={event.eventCode} /></label>
        <label className="form-field"><span>Name</span><input name="name" required defaultValue={event.name} /></label>
        <label className="form-field"><span>Venue</span><input name="venue" required defaultValue={event.venue} /></label>
        <label className="form-field"><span>Category</span><input name="category" required defaultValue={event.category} /></label>
        <label className="form-field"><span>Starts at</span><input name="startsAt" type="datetime-local" required defaultValue={localInputDate(event.startsAt)} /></label>
        <label className="form-field"><span>Price (₹)</span><input name="ticketPrice" type="number" min="0" step="0.01" required defaultValue={event.ticketPrice} /></label>
        <button type="submit" className="button button--outline" disabled={busy}>Save changes</button>
      </form>
      <form className="admin-event__add-seats" onSubmit={(form) => void addSeats(form)}>
        <label className="form-field"><span>Add seats</span><input aria-label={`Seats to add to ${event.name}`} type="number" min="1" step="1" value={seats} onChange={(change) => setSeats(change.target.value)} /></label>
        <button type="submit" className="button button--quiet" disabled={busy}>Add seats</button>
      </form>
    </article>
  );
}

export function AdminPage({ token }: Props) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const result = await apiRequest<EventResponse>("/api/events", { token });
    setEvents(result.events);
  }, [token]);

  useEffect(() => {
    refresh()
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load events."))
      .finally(() => setLoading(false));
  }, [refresh]);

  async function create(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiRequest<SingleEventResponse>("/api/events", {
        method: "POST",
        token,
        body: {
          ...form,
          startsAt: new Date(form.startsAt).toISOString(),
          ticketPrice: Number(form.ticketPrice),
          seatsAvailable: Number(form.seatsAvailable),
        },
      });
      setForm(initialForm);
      setNotice("Your event is on the calendar.");
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create event.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-content">
      <section className="page-heading">
        <p className="eyebrow">BACKSTAGE</p>
        <h1>Make it happen.</h1>
        <p>Put something good on the calendar and make room for more people.</p>
      </section>
      {notice && <p className="notice notice--success" role="status">{notice}</p>}
      {error && <p className="notice notice--error" role="alert">{error}</p>}

      <section className="admin-create">
        <div className="section-heading">
          <div><p className="eyebrow">START SOMETHING</p><h2>Add an event</h2></div>
        </div>
        <form className="admin-create__form" onSubmit={(event) => void create(event)}>
          <label className="form-field"><span>Event code</span><input required value={form.eventCode} onChange={(event) => setForm({ ...form, eventCode: event.target.value })} /></label>
          <label className="form-field"><span>Event name</span><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="form-field"><span>Venue</span><input required value={form.venue} onChange={(event) => setForm({ ...form, venue: event.target.value })} /></label>
          <label className="form-field"><span>Category</span><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option></select></label>
          <label className="form-field"><span>Starts at</span><input required type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /></label>
          <label className="form-field"><span>Ticket price (₹)</span><input required type="number" min="0" step="0.01" value={form.ticketPrice} onChange={(event) => setForm({ ...form, ticketPrice: event.target.value })} /></label>
          <label className="form-field"><span>Seats available</span><input required type="number" min="0" step="1" value={form.seatsAvailable} onChange={(event) => setForm({ ...form, seatsAvailable: event.target.value })} /></label>
          <button type="submit" className="button button--primary" disabled={busy}>Add event <span aria-hidden="true">↗</span></button>
        </form>
      </section>

      <section className="admin-events">
        <div className="section-heading">
          <div><p className="eyebrow">YOUR LINEUP</p><h2>Manage events</h2></div>
          <span className="result-count">{events.length} upcoming</span>
        </div>
        {loading ? <p role="status">Loading events…</p> : events.length === 0 ? (
          <p className="empty-state">No upcoming events yet. Add one above to get started.</p>
        ) : (
          <div className="admin-events__list">
            {events.map((event) => (
              <EventManagementCard
                key={event.id}
                event={event}
                token={token}
                refresh={refresh}
                reportError={setError}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
