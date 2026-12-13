# Gather — Event Ticket Booking

Gather is a full-stack event booking app: attendees discover upcoming events, search by several criteria, book tickets and manage cancellations; administrators manage event listings and seat inventory.

## Stack

| Area | Technologies |
| --- | --- |
| API | Node.js, TypeScript, Express 5, JWT, bcrypt |
| Database | SQLite with `better-sqlite3` (file-backed, foreign keys enabled) |
| Web | React, TypeScript, Vite, Tailwind CSS, React Router |
| Tests | Vitest, Supertest, Testing Library |

## Requirements

- Node.js 20 or newer and npm.
- Windows PowerShell examples are shown below; the npm commands work on other platforms too.

## Install and run

Install the workspace dependencies from the repository root:

```powershell
npm install
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env`. Set a unique `JWT_SECRET` of at least 32 characters and a strong `ADMIN_PASSWORD` of at least 12 characters. The example values are placeholders, not production credentials. `.env` files and local databases are excluded from Git.

Create the local administrator and three sample future events, then start the API:

```powershell
npm run seed
npm run dev:backend
```

The API listens at `http://127.0.0.1:5000`. `DATABASE_PATH` defaults to `backend/data/events.sqlite`; the directory and database are created on first use. The seed command uses the configured `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

In another terminal, start the React app:

```powershell
npm run dev:frontend
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` requests to the local API. The client keeps the token in memory; refreshing the page signs the attendee out.

## API

Protected routes require `Authorization: Bearer <token>`. JSON errors use `{ "error": "..." }`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register an attendee; role is assigned by the server |
| `POST` | `/api/auth/login` | Public | Authenticate and receive a JWT |
| `GET` | `/api/events` | Authenticated | List upcoming events ordered by start time |
| `GET` | `/api/events/search` | Authenticated | Filter by `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin | Create an event |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add `{ "seats": 50 }` to inventory |
| `POST` | `/api/events/:id/book` | Authenticated | Book `{ "tickets": 2 }` |
| `GET` | `/api/bookings/me` | Authenticated | List the signed-in attendee's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel an eligible booking |

Event creation accepts `eventCode`, `name`, `venue`, `category`, `startsAt` (ISO-8601), `ticketPrice` (INR) and `seatsAvailable`.

### Request and response details

All request bodies are JSON. Registration requires `name`, `email`, and `password`; passwords must be 8–72 characters. Login requires `email` and `password`. Both successful responses contain `{ "user": { "id", "name", "email", "role" }, "token": "..." }`; registration returns `201` and login returns `200`. The token is valid for 12 hours.

Create an event with an ISO-8601 `startsAt` value and non-negative price and seat count:

```json
{
  "eventCode": "GATHER-001",
  "name": "Summer Concert",
  "venue": "City Hall",
  "category": "concert",
  "startsAt": "2030-07-18T18:00:00.000Z",
  "ticketPrice": 25,
  "seatsAvailable": 180
}
```

`PUT /api/events/:id` accepts one or more of `eventCode`, `name`, `venue`, `category`, `startsAt`, and `ticketPrice`; seat inventory is changed through the add-seats endpoint. Event list/search responses use `{ "events": [...] }`. Each event has `id`, `eventCode`, `name`, `venue`, `category`, `startsAt`, `ticketPrice`, and `seatsAvailable`.

Search filters are optional and can be combined. Text filters match substrings without case sensitivity. `from` and `to` accept ISO-8601 timestamps or `YYYY-MM-DD` dates (date-only `to` includes that full UTC day); price bounds are inclusive. For example: `/api/events/search?category=concert&from=2030-07-01&to=2030-07-31&minPrice=10&maxPrice=50`.

Booking requests require a positive whole-number `tickets` value and return `{ "booking": ... }` with `201`; cancellation takes no body and returns the updated booking with `200`. `GET /api/bookings/me` returns `{ "bookings": [...] }`. Validation errors return `400`, missing resources `404`, duplicate email/event codes `409`, unauthenticated requests `401`, and non-admin or non-owner requests `403`; error responses have the shape `{ "error": "..." }`.

## Booking rules

- Event codes are unique, case-insensitively; duplicate create/update attempts return `409`.
- Ticket counts must be positive whole numbers no greater than the available inventory. Rejected bookings do not change inventory.
- Events that have started cannot be booked. Booking price is captured at purchase time.
- Booking and seat decrement occur in a SQLite transaction. A conditional inventory update prevents overselling.
- Only the booking owner can cancel, only before the event starts. Cancellation is one-time and restores the booked seats.
- An event with confirmed bookings cannot be deleted, preserving existing tickets and attendee history.
- Registration never accepts an elevated role from the client. Admins are configured through the seed command.

## Tests and build

Run the backend and frontend tests and produce both production builds:

```powershell
npm test
npm run build
```

Verified on 2026-12-13 from the repository root:

| Command | Result |
| --- | --- |
| `npm test` | Backend: 3 test files and 14 tests passed; frontend: 5 test files and 11 tests passed |
| `npm run build` | Backend TypeScript build and frontend TypeScript/Vite production build passed; Vite transformed 50 modules |

See [the test and runtime report](docs/test-report.md) for the detailed browser checks and evidence.

## Screenshots

These screenshots were captured from the running local app against its isolated SQLite database:

![Sign-in screen](docs/screenshots/sign-in.png)
![Registration screen](docs/screenshots/registration.png)
![Event discovery and filters](docs/screenshots/event-dashboard.png)
![My bookings](docs/screenshots/my-bookings.png)
![Administrator event management](docs/screenshots/admin-events.png)

## My AI Usage

**Tool used:** GitHub Copilot SDK in VS Code. No Claude, ChatGPT, Gemini, or Codex session was used to implement this fresh repository.

I used Copilot to translate the supplied PDF into a checklist, scaffold the stack, write backend and frontend code and tests, diagnose test/build failures, and exercise the running application for smoke checks and screenshots. I reviewed the PDF directly and corrected the checklist against its wording. The existing ZIP was used only to compare the requested technology stack; its application code was not copied.

I worked in small slices and ran focused failing tests before implementing most of the API and core UI behaviors. The test runs and implementation are not consistently separated into test-only and implementation-only commits, and the admin UI tests were added after its initial implementation. The Git history therefore does **not** prove strict test-first ordering for every behavior; I do not claim that it does. AI accelerated scaffolding and debugging, while the PDF, explicit business-rule assertions, build checks, and browser behavior remained the verification sources.

The assessment also requires a complete, original conversation history under `prompts/`. No complete native export was available. The files under [prompts/original-copilot-exports/](prompts/original-copilot-exports/) are clearly labeled local-history transcript captures, not native exports; see [the recovery report](prompts/recovery-report.md) for their scope and gaps. **Add the complete Copilot conversation export before submitting.**

A curated record of the prompts and retained outputs is available in [prompts/prompt-history-and-outputs.md](prompts/prompt-history-and-outputs.md) and [prompts/event-ticket-booking-prompts.txt](prompts/event-ticket-booking-prompts.txt). These records are not a substitute for the original conversation export.

## Submission status

The application code and assessment documentation are in Git history. A verified Git bundle is optional and can be created with:

```powershell
git bundle create gather-event-booking.bundle --all
git bundle verify gather-event-booking.bundle
```

The original AI conversation export remains a submission prerequisite. No public Git remote is configured in this workspace.
