# Testing & Debugging

## Automated tests

| Suite | Tool | Count | Needs MongoDB? | Command |
|---|---|---|---|---|
| Backend unit | Jest + Supertest | 48 | No | `cd server && npm run test:unit` |
| Backend integration | Jest + Supertest + mongodb-memory-server | 35 | Yes (auto, in memory) | `cd server && npm run test:integration` |
| Frontend | Vitest + React Testing Library | 20 | No (API is mocked) | `cd client && npm test` |

**What they cover**

- **Status rules**: every allowed and blocked transition; MTTR maths (empty list, bad data).
- **Validation**: register/login/incident schemas, NoSQL-injection object as password, update does not add defaults, limit capped at 50.
- **HTTP layer**: 404 JSON, 401 without/with bad token, broken JSON body, security headers, error mapping (CastError → 400, duplicate key → 409, unknown → 500).
- **Auth flow (real DB)**: register, hashed password stored, `role` from client ignored, duplicate email (409), same message for wrong password and unknown email, deleted user's token rejected.
- **Incidents (real DB)**: create + timeline, saved in MongoDB, field errors, unknown assignee, pagination, every filter, regex-safe search, severity sort, 400 vs 404 ids, partial update, assign/unassign, full lifecycle with `resolvedAt`, invalid jump (422), resolve needs note, reopen clears resolution, notes, delete permissions (reporter / other / admin).
- **Stats (real DB)**: counts per status/severity, "assigned to me", MTTR = 60 min for 30 + 90 min.
- **UI**: redirect to login, client-side errors without API calls, server error shown, login → dashboard + token saved, list renders and sends filters, empty state, expired token logs out, resolve flow needs a note, 404 page message, report-incident form validation and submit.

CI runs all of them on every push (`.github/workflows/ci.yml`).

## Manual test checklist (run before submitting)

- [ ] Register a new user → lands on dashboard
- [ ] Log out → log in again with the same user
- [ ] Wrong password shows "Invalid email or password"
- [ ] Report an incident with an empty form → field errors show
- [ ] Report a SEV1 incident → opens its detail page with a "reported" timeline entry
- [ ] Assign it to another user via Edit → timeline shows "assigned to …"
- [ ] Move: Investigating → Identified → Monitoring → Resolved (note required)
- [ ] Reopen it → resolution disappears
- [ ] Post a note → appears at the top of the timeline
- [ ] Incident list: search, each filter, sort, next/previous page, refresh keeps filters
- [ ] Dashboard numbers match the list
- [ ] Log in as another engineer → cannot delete someone else's incident; admin can
- [ ] Stop the API → UI shows "Cannot reach the server" with a retry button
- [ ] Open `/incidents/000000000000000000000000` → friendly "does not exist" message

## Bugs found and fixed during development

1. **Editing an incident reset its environment to "production".** The update schema was built with `.partial()` from the create schema, and zod still applied the create defaults. So `PATCH { title }` also sent `environment: "production"`, and an empty body passed validation. **Fix:** a separate update schema with no defaults, `.strict()` (rejects unknown fields like `status`) and an "at least one field" check. Covered by tests in `validators.test.js` and `incidents.test.js`.
2. **Emails with spaces around them were rejected.** `z.email().trim()` checks the format before trimming. **Fix:** `z.string().trim().toLowerCase().pipe(z.email())`. Covered by `validators.test.js`.
3. **Test mock bug (frontend):** the fetch mock treated a `[status, body]` pair as a body. Fixed in `src/test/helpers.jsx`.

> Add any bugs you find yourself while testing (with how Code0 helped, if it did).

## Known limitations

- The JWT is stored in `localStorage`. It is simple and works across tabs, but a successful XSS attack could read it. A production version should use an httpOnly cookie with CSRF protection.
- No refresh tokens: after `JWT_EXPIRES_IN` (default 1 day) the user must log in again.
- Any logged-in engineer can edit any incident and change its status (a deliberate choice for a small team tool). Only delete is restricted.
- No real-time updates: other users see changes after a refresh (WebSockets/SSE would fix this).
- No email/Slack notifications when an incident is assigned or escalated.
- The rate limiter keeps counts in memory, so it resets on restart and does not share counts across several server instances.
- Search uses a case-insensitive regex. Fine for thousands of incidents; a MongoDB text or Atlas Search index would be better at large scale.
- `GET /users` returns up to 200 users with no search.
