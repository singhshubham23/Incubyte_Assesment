# Assessment checklist

## Backend setup
- [x] Choose a permitted backend stack and connect a persistent database; do not use in-memory storage.
- [x] Add setup scripts, environment configuration, and Git ignore rules for secrets, generated databases, build output, and dependencies.
- [x] Provide clear local setup and startup instructions.

## Authentication
- [x] Implement `POST /api/auth/register` and `POST /api/auth/login`.
- [x] Hash passwords and issue token-based authentication.
- [x] Protect private endpoints and enforce admin-only operations.

## Event operations
- [x] Implement authenticated listing of upcoming events and event search.
- [x] Search by name, venue, category, date range, and price range.
- [x] Implement admin-only create, update, delete, and add-seats operations.
- [x] Require unique event codes and provide clear conflict errors.

## Booking rules
- [x] Accept only whole ticket counts of at least one, up to current availability.
- [x] Reject bookings for events that have started and preserve seat counts on rejected requests.
- [x] Persist user, event, ticket count, booking-time price total, timestamp, and status.
- [x] Allow only the booking owner to cancel before the event; restore seats and prevent repeat cancellation.

## Frontend workflows
- [x] Build a responsive React SPA using HTML, CSS, and Tailwind.
- [x] Provide registration and login forms.
- [x] Show upcoming events with search and filtering.
- [x] Disable booking for sold-out or started events and allow ticket quantity selection.
- [x] Show the signed-in user's bookings and eligible cancellation actions.
- [x] Provide admin forms for event management and adding seats.

## Documentation and evidence
- [x] Explain the app, stack, and local setup for backend and frontend in `README.md`.
- [x] Add genuine screenshots of the running application.
- [x] Add a test report containing actual test and build results.
- [x] Add the mandatory `My AI Usage` section, including tools, actual uses, and reflection.
- [ ] Save each tool's complete, original AI conversation exports in `prompts/`; do not recreate or summarize them.

## Submission requirements
- [ ] Start with a fresh repository; candidate must confirm the first commit (2026-12-11 14:27:35 +0530) is after receiving the assessment.
- [x] Use frequent, descriptive commits with AI co-author trailers.
- [ ] Demonstrate strict test-first ordering for every behavior in the Git history; some slices have tests and implementation in the same commit, and admin UI tests followed its initial implementation.
- [x] Run required tests and production builds; review the README and Git history.
- [x] Create and verify a Git bundle for private submission.
- [x] Do not submit copied code from another repository.
