import { Router, type Request, type Response } from "express";
import type Database from "better-sqlite3";
import { requireAuth } from "./auth.js";

type BookingRow = {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: "confirmed" | "cancelled";
};

type EventRow = {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: number;
  seats_available: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveId(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

function bookingDto(row: BookingRow) {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: row.total_price,
    bookedAt: row.booked_at,
    status: row.status,
  };
}

function eventDto(row: EventRow) {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.starts_at,
    ticketPrice: row.ticket_price,
    seatsAvailable: row.seats_available,
  };
}

export function createBookingRouter(
  database: Database.Database,
  jwtSecret: string,
): Router {
  const router = Router();
  router.use(requireAuth(database, jwtSecret));

  router.post("/events/:eventId/book", (req: Request, res: Response) => {
    const eventId = positiveId(req.params.eventId);
    if (!eventId) return res.status(400).json({ error: "Event id must be a positive integer." });
    const body: unknown = req.body;
    if (
      !isRecord(body) ||
      typeof body.tickets !== "number" ||
      !Number.isSafeInteger(body.tickets) ||
      body.tickets < 1
    ) {
      return res.status(400).json({ error: "tickets must be a positive whole number." });
    }
    const tickets = body.tickets;

    const user = res.locals.user;
    if (!user) return res.status(401).json({ error: "Authentication token is required." });
    const now = new Date().toISOString();
    // Keep the seat decrement and booking record atomic.
    const result = database.transaction(() => {
      const event = database
        .prepare("SELECT * FROM events WHERE id = ?")
        .get(eventId) as EventRow | undefined;
      if (!event) return { status: 404, error: "Event was not found." } as const;
      if (event.starts_at <= now) {
        return { status: 400, error: "Tickets cannot be booked after the event starts." } as const;
      }
      if (tickets > event.seats_available) {
        return { status: 400, error: "Requested tickets exceed seats available." } as const;
      }

      const inventory = database
        .prepare("UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?")
        .run(tickets, eventId, tickets);
      if (inventory.changes !== 1) {
        return { status: 400, error: "Requested tickets exceed seats available." } as const;
      }

      const bookedAt = new Date().toISOString();
      const result = database
        .prepare(
          `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
           VALUES (?, ?, ?, ?, ?, 'confirmed')`,
        )
        .run(user.id, eventId, tickets, event.ticket_price * tickets, bookedAt);
      const booking = database
        .prepare("SELECT * FROM bookings WHERE id = ?")
        .get(result.lastInsertRowid) as BookingRow;
      return { status: 201, booking } as const;
    })();

    if ("error" in result) return res.status(result.status).json({ error: result.error });
    return res.status(201).json({ booking: bookingDto(result.booking) });
  });

  router.get("/bookings/me", (_req: Request, res: Response) => {
    const user = res.locals.user;
    if (!user) return res.status(401).json({ error: "Authentication token is required." });
    const rows = database
      .prepare(
        `SELECT b.*, e.event_code, e.name, e.venue, e.category, e.starts_at,
                e.ticket_price, e.seats_available
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`,
      )
      .all(user.id) as (BookingRow & Omit<EventRow, "id">)[];
    const bookings = rows.map((row) => ({
      ...bookingDto(row),
      event: eventDto({
        id: row.event_id,
        event_code: row.event_code,
        name: row.name,
        venue: row.venue,
        category: row.category,
        starts_at: row.starts_at,
        ticket_price: row.ticket_price,
        seats_available: row.seats_available,
      }),
    }));
    return res.status(200).json({ bookings });
  });

  router.post("/bookings/:id/cancel", (req: Request, res: Response) => {
    const bookingId = positiveId(req.params.id);
    if (!bookingId) return res.status(400).json({ error: "Booking id must be a positive integer." });
    const user = res.locals.user;
    if (!user) return res.status(401).json({ error: "Authentication token is required." });
    // Restore inventory only when the confirmed booking changes to cancelled.
    const result = database.transaction(() => {
      const booking = database
        .prepare("SELECT * FROM bookings WHERE id = ?")
        .get(bookingId) as BookingRow | undefined;
      if (!booking) return { status: 404, error: "Booking was not found." } as const;
      if (booking.user_id !== user.id) {
        return { status: 403, error: "Only the booking owner can cancel it." } as const;
      }
      if (booking.status !== "confirmed") {
        return { status: 409, error: "Booking has already been cancelled." } as const;
      }
      const event = database
        .prepare("SELECT starts_at FROM events WHERE id = ?")
        .get(booking.event_id) as { starts_at: string } | undefined;
      if (!event || event.starts_at <= new Date().toISOString()) {
        return { status: 409, error: "Booking cannot be cancelled after the event starts." } as const;
      }

      const changed = database
        .prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ? AND status = 'confirmed'")
        .run(bookingId);
      if (changed.changes !== 1) {
        return { status: 409, error: "Booking has already been cancelled." } as const;
      }
      database
        .prepare("UPDATE events SET seats_available = seats_available + ? WHERE id = ?")
        .run(booking.tickets, booking.event_id);
      const updated = database
        .prepare("SELECT * FROM bookings WHERE id = ?")
        .get(bookingId) as BookingRow;
      return { status: 200, booking: updated } as const;
    })();

    if ("error" in result) return res.status(result.status).json({ error: result.error });
    return res.status(200).json({ booking: bookingDto(result.booking) });
  });

  return router;
}
