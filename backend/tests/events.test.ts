import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createDatabase } from "../src/database.js";

describe("admin event operations", () => {
  let directory: string;
  let database: ReturnType<typeof createDatabase>;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let userToken: string;

  const eventInput = (overrides: Record<string, unknown> = {}) => ({
    eventCode: "NIGHT-001",
    name: "Midnight Jazz",
    venue: "The Blue Room",
    category: "concert",
    startsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 42.5,
    seatsAvailable: 80,
    ...overrides,
  });

  beforeEach(async () => {
    directory = mkdtempSync(join(tmpdir(), "event-booking-events-"));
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
  });

  afterEach(() => {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  });

  it("allows admins to create, update, and delete an event", async () => {
    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventInput())
      .expect(201);

    expect(created.body.event).toMatchObject({
      eventCode: "NIGHT-001",
      name: "Midnight Jazz",
      seatsAvailable: 80,
    });

    const updated = await request(app)
      .put(`/api/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Midnight Jazz Ensemble", eventCode: "NIGHT-002" })
      .expect(200);
    expect(updated.body.event).toMatchObject({
      name: "Midnight Jazz Ensemble",
      eventCode: "NIGHT-002",
      seatsAvailable: 80,
    });

    await request(app)
      .delete(`/api/events/${created.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(204);
  });

  it("rejects duplicate event codes when creating or updating events", async () => {
    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventInput())
      .expect(201);
    const second = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventInput({ eventCode: "NIGHT-002", name: "Second Event" }))
      .expect(201);

    const duplicateCreate = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventInput({ eventCode: "night-001" }));
    const duplicateUpdate = await request(app)
      .put(`/api/events/${second.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ eventCode: "NIGHT-001" });

    expect(duplicateCreate.status).toBe(409);
    expect(duplicateCreate.body.error).toMatch(/event code.*already/i);
    expect(duplicateUpdate.status).toBe(409);
    expect(duplicateUpdate.body.error).toMatch(/event code.*already/i);
  });

  it("refuses to delete an event with confirmed bookings", async () => {
    const event = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventInput())
      .expect(201);
    await request(app)
      .post(`/api/events/${event.body.event.id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(201);

    const response = await request(app)
      .delete(`/api/events/${event.body.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/confirmed bookings/i);
    expect(database.prepare("SELECT COUNT(*) AS count FROM events").get()).toEqual({ count: 1 });
    expect(database.prepare("SELECT COUNT(*) AS count FROM bookings").get()).toEqual({ count: 1 });
  });

  it("restricts management operations to admins and validates added seats", async () => {
    const create = (token?: string) => {
      const call = request(app).post("/api/events").send(eventInput());
      return token ? call.set("Authorization", `Bearer ${token}`) : call;
    };

    await create().expect(401);
    await create(userToken).expect(403);

    const event = await create(adminToken).expect(201);
    const addSeats = (token: string, seats: unknown) =>
      request(app)
        .post(`/api/events/${event.body.event.id}/add-seats`)
        .set("Authorization", `Bearer ${token}`)
        .send({ seats });

    await addSeats(adminToken, 25).expect(200).expect(({ body }) => {
      expect(body.event.seatsAvailable).toBe(105);
    });
    await addSeats(adminToken, 0).expect(400);
    await addSeats(userToken, 1).expect(403);
    await request(app)
      .put(`/api/events/${event.body.event.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Not allowed" })
      .expect(403);
    await request(app)
      .delete(`/api/events/${event.body.event.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(403);
  });

  it("lists only upcoming events in start-time order and requires a token", async () => {
    const now = Date.now();
    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventInput({ eventCode: "LATER", name: "Later Show", startsAt: new Date(now + 20_000).toISOString() }))
      .expect(201);
    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventInput({ eventCode: "SOONER", name: "Sooner Show", startsAt: new Date(now + 10_000).toISOString() }))
      .expect(201);
    await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventInput({ eventCode: "PAST", name: "Past Show", startsAt: new Date(now - 10_000).toISOString() }))
      .expect(201);

    await request(app).get("/api/events").expect(401);
    const response = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    expect(response.body.events.map((event: { name: string }) => event.name)).toEqual([
      "Sooner Show",
      "Later Show",
    ]);
  });

  it("searches upcoming events by name, venue, category, date range, and price range", async () => {
    const firstStart = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const matching = eventInput({
      eventCode: "SEARCH-001",
      name: "Jazz Under Stars",
      venue: "Riverside Hall",
      category: "concert",
      startsAt: firstStart.toISOString(),
      ticketPrice: 55,
    });
    const excluded = eventInput({
      eventCode: "SEARCH-002",
      name: "Tech Summit",
      venue: "City Convention Center",
      category: "conference",
      startsAt: new Date(firstStart.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      ticketPrice: 160,
    });
    await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(matching).expect(201);
    await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(excluded).expect(201);

    const criteria = [
      { name: "jazz" },
      { venue: "Riverside" },
      { category: "concert" },
      { from: new Date(firstStart.getTime() - 1000).toISOString(), to: new Date(firstStart.getTime() + 1000).toISOString() },
      { from: firstStart.toISOString().slice(0, 10), to: firstStart.toISOString().slice(0, 10) },
      { minPrice: 50, maxPrice: 60 },
    ];
    for (const query of criteria) {
      const response = await request(app)
        .get("/api/events/search")
        .set("Authorization", `Bearer ${userToken}`)
        .query(query)
        .expect(200);
      expect(response.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
        "SEARCH-001",
      ]);
    }

    await request(app)
      .get("/api/events/search")
      .set("Authorization", `Bearer ${userToken}`)
      .query({ minPrice: 80, maxPrice: 40 })
      .expect(400);
  });
});
