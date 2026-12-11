import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import type Database from "better-sqlite3";

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
};

export function requireAuth(
  database: Database.Database,
  jwtSecret: string,
): RequestHandler {
  return (req, res, next) => {
    const header = req.header("authorization");
    const token = header?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
      return res.status(401).json({ error: "Authentication token is required." });
    }

    try {
      const payload = jwt.verify(token, jwtSecret);
      if (typeof payload === "string" || typeof payload.sub !== "string") {
        return res.status(401).json({ error: "Authentication token is invalid." });
      }

      const user = database
        .prepare("SELECT id, name, email, role FROM users WHERE id = ?")
        .get(Number(payload.sub)) as AuthUser | undefined;
      if (!user) {
        return res.status(401).json({ error: "Authentication token is invalid." });
      }
      res.locals.user = user;
      return next();
    } catch {
      return res.status(401).json({ error: "Authentication token is invalid or expired." });
    }
  };
}

export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (!res.locals.user || res.locals.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access is required." });
  }
  return next();
};
