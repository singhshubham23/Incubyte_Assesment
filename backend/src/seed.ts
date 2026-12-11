import "dotenv/config";
import bcrypt from "bcryptjs";
import { resolve } from "node:path";
import { createDatabase } from "./database.js";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 12) {
  throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters.");
}

const databasePath = resolve(process.cwd(), process.env.DATABASE_PATH ?? "./data/events.sqlite");
const database = createDatabase(databasePath);
const passwordHash = await bcrypt.hash(password, 10);
const seed = database.transaction(() => {
  database
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at)
       VALUES ('Event Admin', ?, ?, 'admin', ?)
       ON CONFLICT(email) DO UPDATE SET
         password_hash = excluded.password_hash,
         role = 'admin'`,
    )
    .run(email, passwordHash, new Date().toISOString());

  const examples = [
    ["GATH-001", "Afterglow: Live at The Foundry", "The Foundry", "concert", 1299, 180, 7],
    ["GATH-002", "Future Fields: A Maker Conference", "Indigo Convention Hall", "conference", 2499, 240, 14],
    ["GATH-003", "Night Market Sessions", "Riverside Commons", "theatre", 799, 120, 21],
  ] as const;
  const insertEvent = database.prepare(
    `INSERT OR IGNORE INTO events
      (event_code, name, venue, category, starts_at, ticket_price, seats_available, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const [code, name, venue, category, price, seats, days] of examples) {
    const startsAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    startsAt.setHours(19, 0, 0, 0);
    insertEvent.run(
      code,
      name,
      venue,
      category,
      startsAt.toISOString(),
      price,
      seats,
      new Date().toISOString(),
    );
  }
});

try {
  await seed();
  console.log(`Admin account and sample events are ready (${email}).`);
} finally {
  database.close();
}
