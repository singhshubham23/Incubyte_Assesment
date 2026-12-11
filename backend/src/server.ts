import "dotenv/config";
import { resolve } from "node:path";
import { createApp } from "./app.js";
import { createDatabase } from "./database.js";

const port = Number(process.env.PORT ?? 5000);
const jwtSecret = process.env.JWT_SECRET;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port.");
}
if (!jwtSecret || jwtSecret.length < 32 || jwtSecret === "replace-this-with-a-long-random-secret") {
  throw new Error("Set JWT_SECRET to a unique, random value of at least 32 characters.");
}

const databasePath = resolve(process.cwd(), process.env.DATABASE_PATH ?? "./data/events.sqlite");
const database = createDatabase(databasePath);
const app = createApp(database, jwtSecret);
const server = app.listen(port, () => {
  console.log(`Event booking API listening on http://127.0.0.1:${port}`);
});

function shutdown() {
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
