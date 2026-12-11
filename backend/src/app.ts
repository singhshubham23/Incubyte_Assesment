import bcrypt from "bcryptjs";
import express, {
  type ErrorRequestHandler,
  type Express,
  type Request,
  type Response,
} from "express";
import jwt from "jsonwebtoken";
import type Database from "better-sqlite3";
import { createEventRouter } from "./events.js";
import { createBookingRouter } from "./bookings.js";

type UserRow = {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: "user" | "admin";
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function publicUser(user: UserRow) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export function createApp(database: Database.Database, jwtSecret: string): Express {
  const app = express();
  app.use(express.json({ limit: "32kb" }));

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    const body: unknown = req.body;
    if (!isRecord(body)) {
      return res.status(400).json({ error: "Request body must be an object." });
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (name.length < 1 || name.length > 120) {
      return res.status(400).json({ error: "Name must be between 1 and 120 characters." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "A valid email address is required." });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: "Password must be between 8 and 72 characters." });
    }
    if (database.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
      return res.status(409).json({ error: "Email is already registered." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    try {
      const result = database
        .prepare(
          "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'user', ?)",
        )
        .run(name, email, passwordHash, new Date().toISOString());
      const user = database
        .prepare("SELECT id, name, email, password_hash, role FROM users WHERE id = ?")
        .get(result.lastInsertRowid) as UserRow;
      const token = jwt.sign({ sub: String(user.id) }, jwtSecret, { expiresIn: "12h" });

      return res.status(201).json({ user: publicUser(user), token });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "SQLITE_CONSTRAINT_UNIQUE"
      ) {
        return res.status(409).json({ error: "Email is already registered." });
      }
      throw error;
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    const body: unknown = req.body;
    const email =
      isRecord(body) && typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = isRecord(body) && typeof body.password === "string" ? body.password : "";
    const user = database
      .prepare("SELECT id, name, email, password_hash, role FROM users WHERE email = ?")
      .get(email) as UserRow | undefined;

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = jwt.sign({ sub: String(user.id) }, jwtSecret, { expiresIn: "12h" });
    return res.status(200).json({ user: publicUser(user), token });
  });

  app.use("/api/events", createEventRouter(database, jwtSecret));
  app.use("/api", createBookingRouter(database, jwtSecret));

  const errors: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof SyntaxError && "body" in error) {
      return res.status(400).json({ error: "Malformed JSON request body." });
    }
    console.error(error);
    return res.status(500).json({ error: "An unexpected server error occurred." });
  };
  app.use(errors);
  return app;
}
