import { Router, type Request, type Response } from "express";
import type Database from "better-sqlite3";
import { requireAdmin, requireAuth } from "./auth.js";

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

type EventInput = {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  startsAt?: string;
  ticketPrice?: number;
  seatsAvailable?: number;
};

const eventFields = [
  "eventCode",
  "name",
  "venue",
  "category",
  "startsAt",
  "ticketPrice",
  "seatsAvailable",
] as const;
const updateFields = new Set(eventFields.filter((field) => field !== "seatsAvailable"));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

function parseEventInput(body: unknown, partial = false): EventInput | string {
  if (!isRecord(body)) return "Request body must be an object.";
  const allowedFields = partial ? updateFields : new Set<string>(eventFields);
  if (Object.keys(body).some((field) => !allowedFields.has(field))) {
    return "Request contains an unsupported event field.";
  }

  const result: EventInput = {};
  const textFields = ["eventCode", "name", "venue", "category"] as const;
  for (const field of textFields) {
    if (body[field] === undefined && partial) continue;
    if (typeof body[field] !== "string" || !body[field].trim()) {
      return `${field} must be a non-empty string.`;
    }
    const value = body[field].trim();
    if (value.length > 160) return `${field} must be at most 160 characters.`;
    result[field] = field === "eventCode" ? value.toUpperCase() : value;
  }

  if (body.startsAt !== undefined || !partial) {
    if (typeof body.startsAt !== "string" || !Number.isFinite(Date.parse(body.startsAt))) {
      return "startsAt must be a valid date and time.";
    }
    result.startsAt = new Date(body.startsAt).toISOString();
  }
  if (body.ticketPrice !== undefined || !partial) {
    if (typeof body.ticketPrice !== "number" || !Number.isFinite(body.ticketPrice) || body.ticketPrice < 0) {
      return "ticketPrice must be a non-negative number.";
    }
    result.ticketPrice = body.ticketPrice;
  }
  if (body.seatsAvailable !== undefined || !partial) {
    if (
      typeof body.seatsAvailable !== "number" ||
      !Number.isSafeInteger(body.seatsAvailable) ||
      body.seatsAvailable < 0
    ) {
      return "seatsAvailable must be a non-negative whole number.";
    }
    result.seatsAvailable = body.seatsAvailable;
  }
  if (partial && Object.keys(result).length === 0) return "At least one event field is required.";
  return result;
}

function eventId(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

function queryString(value: unknown): string | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return null;
  return value.trim();
}

function queryDate(value: unknown, includeEndOfDay = false): string | undefined | null {
  const text = queryString(value);
  if (text === undefined || text === null) return text;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const startOfDay = new Date(`${text}T00:00:00.000Z`);
    if (startOfDay.toISOString().slice(0, 10) !== text) return null;
    if (includeEndOfDay) startOfDay.setUTCHours(23, 59, 59, 999);
    return startOfDay.toISOString();
  }
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function queryPrice(value: unknown): number | undefined | null {
  const text = queryString(value);
  if (text === undefined || text === null) return text;
  if (!text) return null;
  const price = Number(text);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

function isUniqueConstraint(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "SQLITE_CONSTRAINT_UNIQUE"
  );
}

export function createEventRouter(
  database: Database.Database,
  jwtSecret: string,
): Router {
  const router = Router();
  router.use(requireAuth(database, jwtSecret));

  router.get("/search", (req: Request, res: Response) => {
    const name = queryString(req.query.name);
    const venue = queryString(req.query.venue);
    const category = queryString(req.query.category);
    const from = queryDate(req.query.from);
    const to = queryDate(req.query.to, true);
    const minPrice = queryPrice(req.query.minPrice);
    const maxPrice = queryPrice(req.query.maxPrice);
    if (
      name === null ||
      venue === null ||
      category === null ||
      from === null ||
      to === null ||
      minPrice === null ||
      maxPrice === null ||
      (from !== undefined && to !== undefined && from > to) ||
      (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)
    ) {
      return res.status(400).json({ error: "One or more search filters are invalid." });
    }

    const conditions = ["starts_at > ?"];
    const values: (string | number)[] = [new Date().toISOString()];
    const addLikeFilter = (column: string, value: string | undefined) => {
      if (value) {
        conditions.push(`${column} LIKE ? COLLATE NOCASE`);
        values.push(`%${value}%`);
      }
    };
    addLikeFilter("name", name);
    addLikeFilter("venue", venue);
    addLikeFilter("category", category);
    if (from) {
      conditions.push("starts_at >= ?");
      values.push(from);
    }
    if (to) {
      conditions.push("starts_at <= ?");
      values.push(to);
    }
    if (minPrice !== undefined) {
      conditions.push("ticket_price >= ?");
      values.push(minPrice);
    }
    if (maxPrice !== undefined) {
      conditions.push("ticket_price <= ?");
      values.push(maxPrice);
    }
    const rows = database
      .prepare(`SELECT * FROM events WHERE ${conditions.join(" AND ")} ORDER BY starts_at ASC`)
      .all(...values) as EventRow[];
    return res.status(200).json({ events: rows.map(eventDto) });
  });

  router.get("/", (_req: Request, res: Response) => {
    const rows = database
      .prepare("SELECT * FROM events WHERE starts_at > ? ORDER BY starts_at ASC")
      .all(new Date().toISOString()) as EventRow[];
    return res.status(200).json({ events: rows.map(eventDto) });
  });

  const admin = [requireAdmin];
  router.post("/", ...admin, (req: Request, res: Response) => {
    const input = parseEventInput(req.body);
    if (typeof input === "string") return res.status(400).json({ error: input });
    try {
      const result = database
        .prepare(
          `INSERT INTO events
            (event_code, name, venue, category, starts_at, ticket_price, seats_available, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          input.eventCode,
          input.name,
          input.venue,
          input.category,
          input.startsAt,
          input.ticketPrice,
          input.seatsAvailable,
          new Date().toISOString(),
        );
      const event = database
        .prepare("SELECT * FROM events WHERE id = ?")
        .get(result.lastInsertRowid) as EventRow;
      return res.status(201).json({ event: eventDto(event) });
    } catch (error) {
      if (isUniqueConstraint(error)) {
        return res.status(409).json({ error: "Event code is already in use." });
      }
      throw error;
    }
  });

  router.put("/:id", ...admin, (req: Request, res: Response) => {
    const id = eventId(req.params.id);
    if (!id) return res.status(400).json({ error: "Event id must be a positive integer." });
    const input = parseEventInput(req.body, true);
    if (typeof input === "string") return res.status(400).json({ error: input });
    const current = database.prepare("SELECT * FROM events WHERE id = ?").get(id) as EventRow | undefined;
    if (!current) return res.status(404).json({ error: "Event was not found." });

    const values = {
      eventCode: input.eventCode ?? current.event_code,
      name: input.name ?? current.name,
      venue: input.venue ?? current.venue,
      category: input.category ?? current.category,
      startsAt: input.startsAt ?? current.starts_at,
      ticketPrice: input.ticketPrice ?? current.ticket_price,
    };
    try {
      database
        .prepare(
          `UPDATE events SET event_code = ?, name = ?, venue = ?, category = ?, starts_at = ?, ticket_price = ?
           WHERE id = ?`,
        )
        .run(
          values.eventCode,
          values.name,
          values.venue,
          values.category,
          values.startsAt,
          values.ticketPrice,
          id,
        );
    } catch (error) {
      if (isUniqueConstraint(error)) {
        return res.status(409).json({ error: "Event code is already in use." });
      }
      throw error;
    }
    const updated = database.prepare("SELECT * FROM events WHERE id = ?").get(id) as EventRow;
    return res.status(200).json({ event: eventDto(updated) });
  });

  router.delete("/:id", ...admin, (req: Request, res: Response) => {
    const id = eventId(req.params.id);
    if (!id) return res.status(400).json({ error: "Event id must be a positive integer." });
    const confirmedBooking = database
      .prepare("SELECT 1 FROM bookings WHERE event_id = ? AND status = 'confirmed' LIMIT 1")
      .get(id);
    if (confirmedBooking) {
      return res.status(409).json({ error: "Event cannot be deleted while it has confirmed bookings." });
    }
    const result = database.prepare("DELETE FROM events WHERE id = ?").run(id);
    if (result.changes === 0) return res.status(404).json({ error: "Event was not found." });
    return res.status(204).end();
  });

  router.post("/:id/add-seats", ...admin, (req: Request, res: Response) => {
    const id = eventId(req.params.id);
    if (!id) return res.status(400).json({ error: "Event id must be a positive integer." });
    const body: unknown = req.body;
    if (
      !isRecord(body) ||
      typeof body.seats !== "number" ||
      !Number.isSafeInteger(body.seats) ||
      body.seats < 1
    ) {
      return res.status(400).json({ error: "seats must be a positive whole number." });
    }
    const result = database
      .prepare("UPDATE events SET seats_available = seats_available + ? WHERE id = ?")
      .run(body.seats, id);
    if (result.changes === 0) return res.status(404).json({ error: "Event was not found." });
    const event = database.prepare("SELECT * FROM events WHERE id = ?").get(id) as EventRow;
    return res.status(200).json({ event: eventDto(event) });
  });

  return router;
}
