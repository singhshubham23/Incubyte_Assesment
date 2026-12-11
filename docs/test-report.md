# Test and runtime report

## Automated tests

Recorded on 2026-12-11 using the workspace's installed dependencies:

| Command | Result |
| --- | --- |
| `npm run test --workspace backend` | 14 tests passed in 3 files |
| `npm run test --workspace frontend` | 11 tests passed in 5 files |
| `npm run build` | Backend TypeScript compile and frontend TypeScript/Vite production build passed |
| `npm audit --omit=dev --audit-level=moderate` | 0 production dependency vulnerabilities |

The suites cover registration, role assignment, login, event CRUD and validation, unique codes, preserving confirmed bookings on event deletion, event filtering (including date-only end boundaries), booking totals, invalid ticket quantities, inventory preservation, cancellation ownership/timing/restocking, duplicate cancellation, concurrent last-seat requests, attendee forms, event ticket selection, filter reset/search, admin event creation/update/deletion, seat addition, and eligible cancellation controls.

The full `npm audit` reports three development-tool dependency advisories (one moderate and two critical) involving Vitest 3.2.7 and its transitive `@vitest/mocker`/`tinypool` packages. npm identifies a Vitest 5 major-version upgrade as the available fix; it was not applied in this assessment scope. Production dependencies report zero vulnerabilities.

Tests were added before implementation for most behavior slices and each such red/green result was run locally during development. The final history includes tests and implementation together for several slices, and admin-page tests followed the initial page implementation; do not treat the commit sequence as proof of strict TDD for every behavior.

## Browser smoke check

The local Vite application and API were run with an isolated SQLite database outside the repository. In the integrated browser, I:

1. Registered and signed in as an attendee.
2. Loaded the three seeded upcoming events.
3. Booked one ticket and observed the available seat count decrease from 180 to 179.
4. Opened My bookings and verified the confirmed booking, captured total, and eligible cancel control.
5. Signed in as the seeded administrator and opened the event-management screen.

Five screenshots in `screenshots/` were captured from these live pages. These are manual smoke-check evidence, not automated end-to-end tests.

## Remaining submission requirement

The complete original Copilot conversation export is not present. The available session-context tool returns a bounded view rather than a complete export, so no generated or reconstructed transcript is claimed as original. Add the genuine full conversation export under `prompts/` before submission. No GitHub remote is configured; create and verify a bundle after the final commit if submitting privately.
