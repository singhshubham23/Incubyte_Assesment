import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createDatabase } from "../src/database.js";

describe("registration", () => {
  let directory: string;
  let database: ReturnType<typeof createDatabase>;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "event-booking-auth-"));
    database = createDatabase(join(directory, "test.sqlite"));
  });

  afterEach(() => {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  });

  it("creates a regular user and never accepts a client-supplied admin role", async () => {
    const app = createApp(database, "test-only-signing-secret");

    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Riley Example",
        email: "riley@example.com",
        password: "A secure password 123!",
        role: "admin",
      });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: "Riley Example",
      email: "riley@example.com",
      role: "user",
    });
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.token).toEqual(expect.any(String));

    const stored = database
      .prepare("SELECT role, password_hash FROM users WHERE email = ?")
      .get("riley@example.com") as { role: string; password_hash: string };
    expect(stored.role).toBe("user");
    expect(stored.password_hash).not.toBe("A secure password 123!");
  });

  it("rejects duplicate email addresses without creating a second account", async () => {
    const app = createApp(database, "test-only-signing-secret");
    const account = {
      name: "Riley Example",
      email: "riley@example.com",
      password: "A secure password 123!",
    };

    await request(app).post("/api/auth/register").send(account).expect(201);
    const duplicate = await request(app)
      .post("/api/auth/register")
      .send({ ...account, email: "RILEY@example.com" });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toMatch(/email.*already/i);
    expect(database.prepare("SELECT COUNT(*) AS count FROM users").get()).toEqual({
      count: 1,
    });
  });

  it("authenticates registered users and rejects incorrect credentials", async () => {
    const app = createApp(database, "test-only-signing-secret");
    const account = {
      name: "Riley Example",
      email: "riley@example.com",
      password: "A secure password 123!",
    };

    await request(app).post("/api/auth/register").send(account).expect(201);
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "RILEY@example.com", password: account.password });
    const rejected = await request(app)
      .post("/api/auth/login")
      .send({ email: account.email, password: "incorrect password" });

    expect(login.status).toBe(200);
    expect(login.body.user).toMatchObject({
      name: account.name,
      email: account.email,
      role: "user",
    });
    expect(login.body.token).toEqual(expect.any(String));
    expect(rejected.status).toBe(401);
    expect(rejected.body.error).toMatch(/invalid email or password/i);
  });
});
