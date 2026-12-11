import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createDatabase } from "../src/database.js";

describe("ticket bookings", () => {
  let directory: string;
  let database: ReturnType<typeof createDatabase>;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let userToken: string;
  let otherToken: string;

  const future = (days = 30) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  const createEvent = async (overrides: Record<string, unknown> = {}) => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: `BOOK-${Math.random().toString(36).slice(2, 8)}`,
        name: "Booking Event",
        venue: "Main Hall",
        category: "concert",
        startsAt: future(),
        ticketPrice: 40,
        seatsAvailable: 5,
        ...overrides,
      })
      .expect(201);
    return response.body.event as { id: number; seatsAvailable: number };
  };

  const book = (token: string, eventId: number, tickets: unknown) =>
    request(app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${token}`)
      .send({ tickets });

  beforeEach(async () => {
    directory = mkdtempSync(join(tmpdir(), "event-booking-bookings-"));
    database = createDatabase(join(directory, "test.sqlite"));
    app = createApp(database, "test-only-signing-secret");

    const admin = await request(app)
      .post("/api/auth/register")
      .send({ name: "Admin", email: "admin@example.com", password: "A secure password 123!" })
      .expect(201);
    database.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(admin.body.user.id);
    adminToken = admin.body.token;
    const user = await request(app)
      .post("/api/auth/register")
      .send({ name: "User", email: "user@example.com", password: "A secure password 123!" })
      .expect(201);
    userToken = user.body.token;
    const other = await request(app)
      .post("/api/auth/register")
      .send({ name: "Other", email: "other@example.com", password: "A secure password 123!" })
      .expect(201);
    otherToken = other.body.token;
  });

  afterEach(() => {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  });

  it("records the booking-time total and decreases seats only after valid booking", async () => {
    const event = await createEvent({ ticketPrice: 27.5, seatsAvailable: 6 });
    const response = await book(userToken, event.id, 2).expect(201);
    const stored = database
      .prepare("SELECT user_id, event_id, tickets, total_price, booked_at, status FROM bookings")
      .get() as {
      user_id: number;
      event_id: number;
      tickets: number;
      total_price: number;
      booked_at: string;
      status: string;
    };

    expect(response.body.booking).toMatchObject({
      tickets: 2,
      totalPrice: 55,
      status: "confirmed",
    });
    expect(stored).toMatchObject({
      user_id: response.body.booking.userId,
      event_id: event.id,
      tickets: 2,
      total_price: 55,
      status: "confirmed",
    });
    expect(Number.isFinite(Date.parse(stored.booked_at))).toBe(true);

    await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ticketPrice: 35 })
      .expect(200);
    await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.bookings[0]).toMatchObject({
          tickets: 2,
          totalPrice: 55,
          event: { ticketPrice: 35 },
        });
      });

    const updatedEvent = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    expect(updatedEvent.body.events[0].seatsAvailable).toBe(4);
  });

  it("rejects invalid quantities, overselling, and bookings for started events without changing seats", async () => {
    const event = await createEvent({ seatsAvailable: 3 });
    for (const tickets of [0, -1, 1.5, "2", 4]) {
      const response = await book(userToken, event.id, tickets);
      expect(response.status).toBe(400);
    }

    const pastEvent = await createEvent({ startsAt: new Date(Date.now() - 60_000).toISOString() });
    await book(userToken, pastEvent.id, 1).expect(400);
    const inventory = database
      .prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.id) as { seats_available: number };
    expect(inventory.seats_available).toBe(3);
    expect(database.prepare("SELECT COUNT(*) AS count FROM bookings").get()).toEqual({ count: 0 });
  });

  it("allows only the booking owner to cancel before start, restocks once, and lists only their bookings", async () => {
    const event = await createEvent({ seatsAvailable: 4 });
    const booking = await book(userToken, event.id, 2).expect(201);

    await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${otherToken}`)
      .expect(200)
      .expect(({ body }) => expect(body.bookings).toHaveLength(0));
    await request(app)
      .post(`/api/bookings/${booking.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${otherToken}`)
      .expect(403);

    await request(app)
      .post(`/api/bookings/${booking.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200)
      .expect(({ body }) => expect(body.booking.status).toBe("cancelled"));
    await request(app)
      .post(`/api/bookings/${booking.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(409);

    const eventRow = database
      .prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.id) as { seats_available: number };
    expect(eventRow.seats_available).toBe(4);
  });

  it("does not allow cancellation after the event starts", async () => {
    const event = await createEvent({ seatsAvailable: 2 });
    const booking = await book(userToken, event.id, 1).expect(201);
    await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ startsAt: new Date(Date.now() - 1_000).toISOString() })
      .expect(200);

    await request(app)
      .post(`/api/bookings/${booking.body.booking.id}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(409);
    const row = database
      .prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.id) as { seats_available: number };
    expect(row.seats_available).toBe(1);
  });

  it("prevents concurrent requests from overselling the last seat", async () => {
    const event = await createEvent({ seatsAvailable: 1 });
    const responses = await Promise.all([
      book(userToken, event.id, 1),
      book(otherToken, event.id, 1),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 400]);
    const row = database
      .prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.id) as { seats_available: number };
    expect(row.seats_available).toBe(0);
    expect(database.prepare("SELECT COUNT(*) AS count FROM bookings WHERE status = 'confirmed'").get()).toEqual({
      count: 1,
    });
  });
});
