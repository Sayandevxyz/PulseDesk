# PulseDesk

**Automated HTTP uptime monitoring, noise-resistant incident management, and postmortem tracking on the MERN stack.**

Engineering teams and solo builders need immediate visibility when APIs or microservices degrade, without getting paged for every transient packet drop. **PulseDesk** continuously probes registered HTTP/HTTPS endpoints on a configurable schedule, buffers transient blips by requiring **3 consecutive failures** before opening an incident, guarantees **zero duplicate open incidents** under concurrent checks, tracks an auditable incident timeline, auto-resolves outages upon recovery with calculated downtime and **MTTR**, and stores structured engineering postmortems.

---

## Features & User Workflows

- **JWT Authentication & Multi-Tenant Isolation:** Secure registration and login with `bcrypt` password hashing and Bearer JWT authentication. Every service, check record, and incident is strictly scoped to its owning account.
- **Monitored Services CRUD + Instant Probes:** Add, edit, pause/resume, or delete HTTP/HTTPS services with custom polling intervals (`10s–3600s`), expected HTTP status codes, and per-service request timeouts. Trigger immediate probes anytime via **Check Now**.
- **Noise-Resistant Background Worker (`node-cron` + `axios`):** Polls due active services in the background, guards against overlapping in-flight checks, records response latency (`ms`) and HTTP status codes, and expires historical check telemetry automatically via a MongoDB TTL index.
- **Race-Safe Automatic Incident Lifecycle:**
  1. **1–2 consecutive failures:** Service transitions to `degraded`; no incident is opened yet.
  2. **3rd consecutive failure:** Service transitions to `down` and auto-opens an incident (`auto_opened` timeline event).
  3. **Concurrency protection:** A MongoDB partial unique index (`{ service: 1 }` where `status: 'open'`) plus `E11000` conflict fallback ensures concurrent checks can never create duplicate open incidents.
  4. **Recovery:** A passing check resets `consecutiveFailures` to `0`, restores status to `up`, atomically auto-resolves any open incident, computes `durationMs`, and logs an `auto_resolved` timeline entry.
- **Incident Timelines & Postmortems:** Add investigation notes, toggle status or severity manually, and capture structured postmortems (`rootCause`, `impact`, `resolution`, `prevention`).
- **Observability Dashboard:** View Overall Uptime %, Avg Response Time, Open Incidents, Mean Time To Recovery (MTTR), Recharts uptime/latency trend visualizations, and per-service health breakdowns across `24h`, `7d`, and `30d` windows.
- **On-Demand Demo Endpoint (`/demo/flaky`):** Built-in toggleable target endpoint (`down`, `flaky`, `up`) so reviewers can demonstrate the full 3-failure auto-open and auto-resolve workflow in seconds.
- **Responsive Accessible UI + Dark Mode:** Built with React, Vite, Tailwind CSS, native `<dialog>` modals, skeleton loaders, empty states, toast notifications, and persistent light/dark theme switching.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js, Express.js, Mongoose, MongoDB, `node-cron`, `axios`, `jsonwebtoken`, `bcrypt`, `zod`, `helmet`, `cors`, `express-rate-limit` |
| **Frontend** | React 18, Vite, React Router, Tailwind CSS v4, Recharts, Axios |
| **Testing & Quality** | Jest, Supertest, `mongodb-memory-server`, ESLint, Prettier |
| **DevOps & CI** | Docker, Docker Compose, Nginx, GitHub Actions |

---

## Architecture & Folder Structure

### Architecture Diagram

```mermaid
flowchart LR
  User["Browser (React + Vite + Tailwind + Recharts)"] -->|REST JSON + Bearer JWT| API["Express API (/api/*)"]
  API -->|Auth, CRUD, Stats| Services["Service Layer (auth, service, check, incident, dashboard)"]
  Cron["node-cron Monitor Worker"] -->|Every 10s finds due services| Services
  Services -->|HTTP GET with timeout| Targets["Monitored Endpoints & /demo/flaky"]
  Services -->|Mongoose ODM + Partial Unique & TTL Indexes| DB[(MongoDB)]
```

### Folder Structure

```text
PulseDesk/
├── .github/workflows/ci.yml        # Lint, format check, test, and build workflow
├── docs/
│   ├── PLAN.md                     # Architecture, schemas, API contract & test plan
│   ├── TESTING.md                  # Automated & manual QA report
│   ├── CODE0_TASKS.md              # 5 structured VS Code Code0 tasks
│   ├── CODE0_LOG.md                # Template log for real Code0 verification runs
│   └── screenshots/                # Placeholders for UI screenshots & demo media
├── backend/
│   ├── src/
│   │   ├── config/                 # Env validation & MongoDB connection/indexes
│   │   ├── controllers/            # Thin HTTP handlers
│   │   ├── jobs/                   # node-cron background monitor worker
│   │   ├── middleware/             # JWT auth, Zod validation, rate limits, error handler
│   │   ├── models/                 # User, Service, Check (TTL), Incident (partial unique)
│   │   ├── routes/                 # Express route bindings
│   │   ├── services/               # Core business logic with JSDoc
│   │   ├── utils/                  # AppError, apiResponse, asyncHandler, formatters
│   │   └── validators/             # Zod request schemas
│   ├── tests/                      # Jest + Supertest + mongodb-memory-server suites
│   ├── app.js                      # Express app factory
│   ├── server.js                   # Server & worker entrypoint
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/             # Layout, native <dialog> modals, skeletons, badges
│   │   ├── context/                # AuthContext, ThemeContext, ToastContext
│   │   ├── hooks/                  # useAsyncData, usePolling
│   │   ├── pages/                  # Login, Register, Dashboard, Services, ServiceDetail, Incidents, IncidentDetail
│   │   ├── services/               # Axios client & API modules
│   │   └── utils/                  # Formatters & badge mappings
│   ├── nginx.conf                  # Production SPA + /api and /demo reverse proxy
│   └── Dockerfile
├── docker-compose.yml              # MongoDB + Backend + Frontend Nginx stack
├── .env.example                    # Environment configuration template
├── LICENSE                         # MIT License
└── README.md
```

---

## Setup & Installation

### Prerequisites
- **Node.js** `>= 20` and **npm**
- **MongoDB** (local instance, MongoDB Atlas URI, or Docker)

### 1. Clone & Configure Environment
```bash
git clone https://github.com/Sayandevxyz/PulseDesk.git
cd PulseDesk
cp .env.example backend/.env
```
Update `backend/.env` if needed (especially `MONGO_URI` and `JWT_SECRET`).

### 2. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

---

## How to Run

### Option A — Local Development (2 terminals)
**Terminal 1 (Backend API + Cron Worker on `http://localhost:5000`):**
```bash
cd backend
npm run dev
```
*(If you do not have a local `mongod` service or MongoDB Atlas URI configured yet, run `npm run dev:memory` instead to boot an automatic in-memory MongoDB instance for local demos.)*

**Terminal 2 (Frontend Vite Dev Server on `http://localhost:5173`):**
```bash
cd frontend
npm run dev
```
The Vite dev server proxies `/api/*` and `/demo/*` requests directly to `http://localhost:5000`.

### Option B — Docker Compose (MongoDB + Backend + Frontend)
```bash
docker compose up --build
```
- **Frontend UI:** `http://localhost:8080`
- **Backend API:** `http://localhost:5000/api/health`

---

## Screenshots & Demo

> Placeholders in [`docs/screenshots/`](./docs/screenshots/README.md). Capture and commit real screenshots after running the app locally:

| View | Expected Asset |
| --- | --- |
| Operations Dashboard | `docs/screenshots/dashboard.png` |
| Monitored Services & `/demo/flaky` Controls | `docs/screenshots/services.png` |
| Service Detail (Latency Chart & Check History) | `docs/screenshots/service-detail.png` |
| Incident Timeline & Postmortem | `docs/screenshots/incident-detail.png` |
| Dark Mode Preview | `docs/screenshots/dark-mode.png` |
| End-to-End Demo Recording | `docs/screenshots/demo.gif` (or video link) |

---

## API Overview

All responses follow a consistent envelope: `{ "success": boolean, "data": any, "message": string }`.

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API & MongoDB readiness probe |
| `GET` | `/demo/flaky` | Public | Simulated flaky endpoint (`200` or `503`) |
| `POST` | `/api/demo/flaky/mode` | Public | Set demo mode (`up`, `down`, `flaky`) |
| `POST` | `/api/auth/register` | Public | Register account and issue JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue JWT |
| `GET` | `/api/auth/me` | Bearer | Get authenticated user profile |
| `GET` | `/api/services` | Bearer | List user's services (`?status=&search=`) |
| `POST` | `/api/services` | Bearer | Create a monitored service |
| `GET` | `/api/services/:id` | Bearer | Fetch service details |
| `PUT` / `PATCH` | `/api/services/:id` | Bearer | Update service configuration |
| `DELETE` | `/api/services/:id` | Bearer | Delete service and cascade checks/incidents |
| `POST` | `/api/services/:id/check` | Bearer | Execute immediate manual health check |
| `GET` | `/api/services/:id/checks` | Bearer | Paginated check history & recent latency series |
| `GET` | `/api/incidents` | Bearer | List incidents (`?status=&severity=&page=`) |
| `GET` | `/api/incidents/:id` | Bearer | Fetch incident detail, timeline & postmortem |
| `POST` | `/api/incidents/:id/notes` | Bearer | Append investigation note to timeline |
| `PATCH` | `/api/incidents/:id/status` | Bearer | Manually resolve/reopen or change severity |
| `PUT` | `/api/incidents/:id/postmortem` | Bearer | Save structured postmortem |
| `GET` | `/api/dashboard/stats` | Bearer | Uptime %, avg latency, open incidents, MTTR, chart trend |

---

## Testing: How to Run & Observed Results

### Run Automated Checks
```bash
# Backend ESLint, Prettier check, and Jest + Supertest suites
cd backend
npm run lint
npm run format:check
npm run test:coverage

# Frontend ESLint, Prettier check, and production Vite build
cd ../frontend
npm run lint
npm run format:check
npm run build
```

### Observed Results
- **Backend Jest Suites (`tests/*.test.js`):** **5 passed / 5 total**, **15 passed / 15 total tests** against in-memory MongoDB `7.0.24` (`30.66s`).
- **Code Coverage:** **84.73% Statements**, **85.03% Lines**, **81.92% Functions**, **56.91% Branches**.
- **Linters & Build:** `eslint .` (0 errors, 0 warnings) and `prettier --check .` passed on both backend and frontend; `vite build` bundled 540 modules in `8.76s`.
- **Live End-to-End Proxy Run:** Verified registration, service creation, 3 consecutive `/demo/flaky` failures -> `auto_opened`, timeline note, recovery check -> `auto_resolved`, postmortem persistence, and dashboard stats via live Vite proxy (`:5173`) -> Express (`:5000`) -> MongoDB (`7.0.24`).

See [`docs/TESTING.md`](./docs/TESTING.md) for the complete test breakdown and manual UI QA checklist.

---

## AI Development Experience (`frigga.code0`)

To maintain authentic engineering transparency, the repository includes a structured Code0 task guide ([`docs/CODE0_TASKS.md`](./docs/CODE0_TASKS.md)) and an activity log template ([`docs/CODE0_LOG.md`](./docs/CODE0_LOG.md)) covering 5 hands-on VS Code verification workflows:

1. Explaining the incident auto-open & auto-resolve service boundaries
2. Generating additional Jest edge-case tests for incident reopening & timeouts
3. Tracing and verifying the duplicate-incident race-condition guard
4. Auditing controller-to-service separation in `demoController.js` / `serviceController.js`
5. Performing a security review of the JWT auth middleware and rate limiters

*(Note: `docs/CODE0_LOG.md` is intentionally kept as an unpopulated template ready to record real interactive Code0 sessions in VS Code.)*

---

## Design Decisions & Trade-Offs

- **Why 3 consecutive failures before opening an incident?** Single-check failures frequently occur due to transient DNS hiccups, brief container restarts, or packet loss. Moving to `degraded` on failures 1–2 and opening an incident only at `consecutiveFailures >= 3` prevents alert fatigue while preserving check history for debugging.
- **Why a MongoDB partial unique index for duplicate prevention?** Checking `Incident.findOne({ status: 'open' })` in application code alone is vulnerable to check-then-insert race conditions. Enforcing `{ service: 1 }` with `unique: true` and `partialFilterExpression: { status: 'open' }` guarantees uniqueness at the database engine layer while still allowing multiple historical `resolved` incidents per service.
- **Why `node-cron` inside the API process instead of Redis/BullMQ?** For a single-node MERN deployment, `node-cron` paired with an in-memory `inFlightServiceIds` set and atomic MongoDB `$inc` keeps deployment simple (only MongoDB required) without sacrificing interval accuracy or overlap safety.
- **Why a TTL index on `Check`?** Check telemetry grows linearly (`services × checks/day`). A MongoDB TTL index on `checkedAt` (`CHECK_TTL_SECONDS`, default 30 days) caps storage automatically without external cron cleanup scripts.
- **Why Axios `validateStatus: () => true`?** Treating 4xx/5xx responses as resolved HTTP responses lets PulseDesk inspect the exact status code (`expectedStatus` mismatch) and measure accurate response latency cleanly without exception-driven control flow.

---

## Known Limitations & Future Improvements

- **Single-Node Scheduler:** The `node-cron` worker runs inside the Node process; scaling horizontally across multiple backend replicas without distributed locking (e.g., Redis/BullMQ or MongoDB lease locks) would cause each replica to poll due services independently.
- **External Notifications:** Incidents are surfaced in the dashboard and APIs, but outbound alert channels (Slack webhooks, PagerDuty, email/SMTP) are not yet wired.
- **GET-Only Probes & Single Region:** Probes currently issue HTTP `GET` requests from one origin without custom request headers/bodies, SSL certificate expiry alerts, or multi-region consensus checks.
- **Runtime Checks Not Yet Executed in This Environment:** `docker compose up` and live Chrome DevTools visual inspection were not run during initial setup because Docker Desktop and Chrome remote debugging were inactive; use the checklist in [`docs/TESTING.md`](./docs/TESTING.md) when running locally.
