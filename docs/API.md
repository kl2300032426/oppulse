# OpsPulse API

Base URL: `http://localhost:5000/api`
All endpoints except `health`, `register` and `login` need the header `Authorization: Bearer <token>`.

## Response format

Success:
```json
{ "success": true, "data": { }, "meta": { } }
```
Error:
```json
{ "success": false, "error": { "code": "BAD_REQUEST", "message": "Validation failed",
  "details": [{ "field": "title", "message": "Title must be at least 5 characters" }] } }
```

| Status | When |
|---|---|
| 400 | Invalid body, query or id (with `details` per field) |
| 401 | No token, bad or expired token, wrong login |
| 403 | Logged in but not allowed (e.g. delete someone else's incident) |
| 404 | Incident or route not found |
| 409 | Email already registered |
| 422 | Valid request but breaks a business rule (bad status change) |
| 429 | Too many login/register attempts |
| 500 | Unexpected server error (message hidden in production) |

## Auth

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` | Password: 8–72 chars, a letter and a number. Returns `{ user, token }` (201) |
| POST | `/auth/login` | `{ email, password }` | Returns `{ user, token }` |
| GET | `/auth/me` | – | Current user |
| GET | `/users` | – | All users (for the assignee dropdown) |

## Incidents

| Method | Path | Body / Query | Notes |
|---|---|---|---|
| GET | `/incidents` | `status` (`open`…`resolved` or `active`), `severity`, `environment`, `assignee` (`me`, `unassigned` or user id), `q`, `sort` (`newest`, `oldest`, `severity`), `page`, `limit` (max 50) | Returns list (no timeline) + `meta: { page, limit, total, totalPages }` |
| POST | `/incidents` | `{ title, service, severity, description?, environment?, assignee? }` | 201, status starts as `open` |
| GET | `/incidents/:id` | – | Includes `timeline` (newest first) and `allowedNextStatuses` |
| PATCH | `/incidents/:id` | any of `title, description, service, environment, severity, assignee` | Status cannot be changed here |
| PATCH | `/incidents/:id/status` | `{ status, note? }` | `note` (min 5 chars) required for `resolved`. 422 if the move is not allowed |
| POST | `/incidents/:id/notes` | `{ message }` | Adds a timeline note (201) |
| DELETE | `/incidents/:id` | – | Reporter or admin only (204) |

## Dashboard

| Method | Path | Returns |
|---|---|---|
| GET | `/stats/summary` | `total, active, assignedToMe, byStatus, activeBySeverity, resolvedLast30Days, mttrMinutesLast30Days` |

## Quick try with curl

```bash
TOKEN=$(curl -s -X POST localhost:5000/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"priya@opspulse.dev","password":"Password123"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).data.token")

curl -s localhost:5000/api/incidents?status=active -H "Authorization: Bearer $TOKEN"
```
