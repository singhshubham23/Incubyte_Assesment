# Assessment checklist

## Backend setup
- [ ] Choose a permitted backend stack and connect a persistent database; do not use in-memory storage.
- [ ] Add setup scripts, environment configuration, and Git ignore rules for secrets, generated databases, build output, and dependencies.
- [ ] Provide clear local setup and startup instructions.

## Authentication
- [ ] Implement `POST /api/auth/register` and `POST /api/auth/login`.
- [ ] Hash passwords and issue token-based authentication.
- [ ] Protect private endpoints and enforce admin-only operations.

## Event operations
- [ ] Implement authenticated listing of upcoming events and event search.
- [ ] Search by name, venue, category, date range, and price range.
- [ ] Implement admin-only create, update, delete, and add-seats operations.
- [ ] Require unique event codes and provide clear conflict errors.

## Booking rules
- [ ] Accept only whole ticket counts of at least one, up to current availability.
- [ ] Reject bookings for events that have started and preserve seat counts on rejected requests.
- [ ] Persist user, event, ticket count, booking-time price total, timestamp, and status.
- [ ] Allow only the booking owner to cancel before the event; restore seats and prevent repeat cancellation.

## Frontend workflows
- [ ] Build a responsive React SPA using HTML, CSS, and Tailwind.
- [ ] Provide registration and login forms.
- [ ] Show upcoming events with search and filtering.
- [ ] Disable booking for sold-out or started events and allow ticket quantity selection.
- [ ] Show the signed-in user's bookings and eligible cancellation actions.
- [ ] Provide admin forms for event management and adding seats.

## Documentation and evidence
- [ ] Explain the app, stack, and local setup for backend and frontend in `README.md`.
- [ ] Add genuine screenshots of the running application.
- [ ] Add a test report containing actual test and build results.
- [ ] Add the mandatory `My AI Usage` section, including tools, actual uses, and reflection.
- [ ] Save each tool's complete, original AI conversation exports in `prompts/`; do not recreate or summarize them.

## Submission requirements
- [ ] Start with a fresh repository whose first commit is after receiving the assessment.
- [ ] Use frequent, descriptive commits; AI-assisted commits require an AI co-author trailer.
- [ ] Run required tests and production builds; review the README and Git history.
- [ ] Push a public repository or create and verify a Git bundle.
- [ ] Do not submit copied code from another repository.
