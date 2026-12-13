# Test and runtime report

## Automated tests

Run on 2026-12-11 using the workspace's installed dependencies:

| Command | Result |
| --- | --- |
| `cd backend && npm test` | 3 test files passed; 14 tests passed, 0 failed |
| `cd frontend && npm test` | 5 test files passed; 11 tests passed, 0 failed |
| `cd frontend && npx vite build` | Passed; Vite 6.4.6 transformed 50 modules and produced the production build |
| `npm audit --omit=dev --audit-level=moderate` | 0 production dependency vulnerabilities |

The suites cover registration, role assignment, login, event CRUD and validation, unique codes, preserving confirmed bookings on event deletion, event filtering (including date-only end boundaries), booking totals, invalid ticket quantities, inventory preservation, cancellation ownership/timing/restocking, duplicate cancellation, concurrent last-seat requests, attendee forms, event ticket selection, filter reset/search, admin event creation/update/deletion, seat addition, and eligible cancellation controls.

The full `npm audit` reports three development-tool dependency advisories (one moderate and two critical) involving Vitest 3.2.7 and its transitive `@vitest/mocker`/`tinypool` packages. npm identifies a Vitest 5 major-version upgrade as the available fix; it was not applied in this assessment scope. Production dependencies report zero vulnerabilities.

Tests were added before implementation for most behavior slices and each such red/green result was run locally during development. The final history includes tests and implementation together for several slices, and admin-page tests followed the initial page implementation; do not treat the commit sequence as proof of strict TDD for every behavior.

## Browser smoke check

The local Vite application and API were run with an isolated SQLite database file outside the repository. In the integrated browser, I:

1. Registered an attendee and loaded all three seeded upcoming events.
2. Booked one ticket and observed the available seat count decrease from 180 to 179.
3. Opened My bookings, verified the booking and cancel action, cancelled it, and verified the cancel action disappeared.
4. Signed in as the seeded administrator; created an event with no seats and confirmed its Book button was disabled; added seats, updated the event, and deleted it.
5. Attempted to open the admin route as the attendee and observed the route redirect to the dashboard. Backend tests also confirm non-admin requests receive `403` for admin operations.
6. Checked Dashboard and My bookings at 390px and 1440px viewport widths. At each size, document scroll width did not exceed the document client width.

Screenshots in `docs/screenshots/` were captured from the running app during this review. These are manual smoke-check evidence, not automated end-to-end tests.

## Remaining submission requirement

The complete original Copilot conversation export is not present. The available session-context tool returns a bounded view rather than a complete export, so no generated or reconstructed transcript is claimed as original. Add the genuine full conversation export under `prompts/` before submission. No GitHub remote is configured; create and verify a bundle after the final commit if submitting privately.
