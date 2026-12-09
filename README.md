# OpsPulse – Incident Tracker for DevOps Teams

OpsPulse is a full-stack **MERN** app that helps small engineering and DevOps teams **report, own and resolve production incidents**.

When something breaks (an API returns 502, a disk is almost full, a deploy pipeline fails), teams often track it in chat messages. Updates get lost, nobody knows who owns it, and nobody can answer "how long do we take to fix things?". OpsPulse gives every incident:

- a clear **severity** (SEV1–SEV4) and **owner**
- a **status lifecycle** with enforced rules (`open → investigating → identified → monitoring → resolved`)
- a **timeline** of every change and update
- a **dashboard** with active incidents and **MTTR** (Mean Time To Resolve)

---

## 1. Features

**Authentication**
- Register and log in with email + password (passwords hashed with bcrypt)
- JWT-based sessions; expired sessions log the user out automatically
- Roles: `engineer` (default) and `admin`. Clients can never set their own role.
- Rate limiting on login/register (20 requests / 15 min per IP)

**Incidents**
- Report an incident: title, service, environment, severity, assignee, description
- List with **search** (title/service), **filters** (status, severity, environment, assignee), **sorting** and **pagination**. Filters are kept in the URL, so they survive a refresh and can be shared.
- Edit details and assign/unassign an engineer
- Change status with **server-enforced transition rules** (e.g. you cannot jump from `open` to `monitoring`)
- Resolving **requires a resolution note**; reopening clears it
- Post updates (notes) to the incident timeline
- Delete: only the reporter or an admin

**Dashboard**
- Active incidents, active SEV1 count, "assigned to me"
- Resolved in last 30 days and **MTTR**
- Incidents by status (bar chart) and active by severity
- Top 5 active incidents, most severe first

**Quality**
- Validation on both client and server (zod schemas on the server)
- One consistent JSON error format and HTTP status codes (400, 401, 403, 404, 409, 422, 500)
- Security headers (helmet), CORS allow-list, JSON body size limit, NoSQL-injection protection
- 48 backend unit tests, 35 backend integration tests (real MongoDB), 20 frontend tests, GitHub Actions CI

## 2. Technologies Used

| Layer | Tech |
|---|---|
| Frontend | React 19, React Router, Vite, plain CSS |
| Backend | Node.js (22.22+), Express 5 |
| Database | MongoDB with Mongoose 9 |
| Auth | JSON Web Tokens, bcryptjs |
| Validation | zod |
| Security | helmet, cors, express-rate-limit |
| Testing | Jest + Supertest + mongodb-memory-server (API), Vitest + React Testing Library (UI) |
| Tooling | oxlint, nodemon, concurrently, Docker Compose (MongoDB), GitHub Actions |
| AI tool | Code0 VS Code extension (see section 8) |

## 3. Architecture

```
┌───────────────────────┐      HTTP/JSON       ┌───────────────────────────┐      ┌──────────┐
│  React (Vite) client  │  ─────────────────▶  │  Express API (/api/...)   │ ───▶ │ MongoDB  │
│  pages → api/client   │  Authorization:      │  routes → validate(zod)   │      │ users    │
│  AuthContext (JWT)    │  Bearer <token>      │  → protect(JWT) → control │      │ incidents│
└───────────────────────┘                      │  → Mongoose models        │      └──────────┘
                                               │  errorHandler (one format)│
                                               └───────────────────────────┘
```

**Request flow (server):** `route → validate (zod) → protect (JWT) → controller → Mongoose model → JSON`. Any error thrown anywhere goes to one `errorHandler`, which sends `{ success: false, error: { code, message, details } }`.

### Folder structure

```
opspulse/
├── server/
│   ├── src/
│   │   ├── config/        env.js (checks env vars), db.js (Mongo connection)
│   │   ├── models/        User.js, Incident.js (with embedded timeline)
│   │   ├── validators/    schemas.js (all request shapes, zod)
│   │   ├── middleware/    auth.js (protect/authorize), validate.js, errorHandler.js
│   │   ├── controllers/   auth, incident, stats
│   │   ├── routes/        index.js (all endpoints in one place)
│   │   ├── utils/         ApiError.js, incidentRules.js (status rules, MTTR), token.js
│   │   ├── app.js         builds the Express app (used by tests)
│   │   ├── server.js      connects DB + starts the server
│   │   └── seed.js        demo data
│   └── tests/
│       ├── unit/          no database needed
│       └── integration/   real MongoDB (in-memory)
├── client/
│   └── src/
│       ├── api/client.js  fetch wrapper (token, errors)
│       ├── context/       AuthContext.jsx
│       ├── hooks/         useApi.js (loading / error / data)
│       ├── components/    Layout, IncidentForm, StatusControl, Timeline, Pagination, ui
│       ├── pages/         Auth, Dashboard, Incidents, IncidentDetail, IncidentForm pages
│       ├── utils/         format.js, validation.js
│       └── test/          Vitest tests
├── docs/                  API.md, TESTING.md, CODE0_LOG.md, UNDERSTANDING.md
├── docker-compose.yml     local MongoDB
└── .github/workflows/ci.yml
```

### Data model

**User**: `name, email (unique), password (hashed, never returned), role`

**Incident**: `title, description, service, environment, severity, status, reporter → User, assignee → User, resolvedAt, resolutionNote, timeline[]`

Each **timeline entry**: `type (created | status_change | note | assignment | update), message, from, to, author → User, createdAt`.
The timeline is **embedded** in the incident because it is always read together with it and is small (an incident has tens of updates, not thousands).

### Status rules

```
open ──▶ investigating ──▶ identified ──▶ monitoring ──▶ resolved
  │            │                │              │  ▲          │
  └────────────┴────────────────┴──────────────┘  │          │
           (any active incident can be resolved)  │          │
                    monitoring ──▶ investigating (fix did not work)
                                        resolved ──▶ investigating (reopen)
```

Rules live in `server/src/utils/incidentRules.js`. The API also returns `allowedNextStatuses`, so the UI only shows valid buttons.

Full endpoint list: [docs/API.md](docs/API.md)

## 4. Setup and Installation

**You need:** Node.js 22.22 or newer, npm, and MongoDB (one of: local install, Docker, or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/kl2300032426/oppulse.git
cd oppulse

# install root, server and client packages
npm run install:all

# server config
cp server/.env.example server/.env
# then open server/.env and set MONGO_URI and JWT_SECRET
```

**MongoDB options**
- Docker: `docker compose up -d` → use `MONGO_URI=mongodb://127.0.0.1:27017/opspulse`
- Atlas: create a free cluster and paste its connection string into `MONGO_URI`

**Create a strong JWT secret:**
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**(Optional) Load demo data:**
```bash
npm run seed
```
Demo logins: `admin@opspulse.dev / Admin@1234` (admin), `priya@opspulse.dev / Password123`, `arjun@opspulse.dev / Password123`.

## 5. Running the Application

```bash
npm run dev
```
- React app: http://localhost:5173
- API: http://localhost:5000/api (health check: `/api/health`)

In development, Vite sends `/api` calls to the Express server, so there are no CORS issues.

**Run tests**
```bash
npm test                         # everything
cd server && npm run test:unit   # fast, no database
cd server && npm run test:integration   # downloads MongoDB once (~100 MB)
cd client && npm test
```

**Production build**
```bash
npm run build          # client → client/dist
cd server && NODE_ENV=production npm start
```

## 6. Screenshots

**Dashboard** – active incidents, SEV1 count, MTTR, incidents by status and severity

![Dashboard](docs/screenshots/dashboard.png)

**Incident list** – search, filters, sorting and pagination

![Incident list](docs/screenshots/incidents.png)

**Report an incident** – form with client and server validation

![Report incident](docs/screenshots/new-incident.png)

<!-- Add after taking it:
**Incident detail** – status control, resolution note and activity timeline

![Incident detail](docs/screenshots/incident-detail.png)
-->

## 7. Testing and Known Limitations

What was tested, bugs found and fixed, and known limitations: [docs/TESTING.md](docs/TESTING.md)

## 8. AI Development Experience (Code0)

> **TODO (Nagendra): write this section yourself after using Code0.** Describe honestly how Code0 helped, where it was wrong, and what you checked yourself. Keep the detailed log in [docs/CODE0_LOG.md](docs/CODE0_LOG.md).

## 9. Tasks Where I Used Code0

> **TODO (Nagendra): fill in 3–5 real tasks from [docs/CODE0_LOG.md](docs/CODE0_LOG.md).**

| # | Task | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

---

**Author:** Thalapaneni Nagendra · Submission for the Frigga Cloud Labs Software Developer Intern assessment
