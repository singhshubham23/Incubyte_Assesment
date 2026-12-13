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

## Booking rules

- Event codes are unique, case-insensitively; duplicate create/update attempts return `409`.
- Ticket counts must be positive whole numbers no greater than the available inventory. Rejected bookings do not change inventory.
- Events that have started cannot be booked. Booking price is captured at purchase time.
- Booking and seat decrement occur in a SQLite transaction. A conditional inventory update prevents overselling.
- Only the booking owner can cancel, only before the event starts. Cancellation is one-time and restores the booked seats.
- An event with confirmed bookings cannot be deleted, preserving existing tickets and attendee history.
- Registration never accepts an elevated role from the client. Admins are configured through the seed command.

## Tests and build

Run the backend and frontend tests and produce the frontend production build:

```powershell
cd backend
npm test
cd ..\frontend
npm test
npx vite build
```

Verified on 2026-12-11:

| Command | Result |
| --- | --- |
| `cd backend && npm test` | 3 test files passed; 14 tests passed, 0 failed |
| `cd frontend && npm test` | 5 test files passed; 11 tests passed, 0 failed |
| `cd frontend && npx vite build` | Passed; Vite transformed 50 modules and produced the build |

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

The assessment also requires a complete, original conversation history under `prompts/`. This environment exposes only a bounded session-context view, not a complete export. No reconstructed transcript is included or represented as a genuine export. **Add the complete Copilot conversation export before submitting.**

## Submission status

The app and evidence are committed locally. A verified Git bundle can be created with:

```powershell
git bundle create gather-event-booking.bundle --all
git bundle verify gather-event-booking.bundle
```

The original AI conversation export remains a submission prerequisite. No public Git remote is configured in this workspace.
