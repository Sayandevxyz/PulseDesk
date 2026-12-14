# PulseDesk — Architecture & Implementation Plan

## 1. Problem Statement

Engineering teams and indie developers rely on external APIs, microservices, and web endpoints that can silently degrade or go down before customers report issues. Lightweight teams need a self-hosted tool that continuously monitors endpoint availability, filters out transient network blips before paging anyone, tracks incident timelines from detection through recovery, measures Mean Time To Recovery (MTTR), and captures structured postmortems so failures turn into actionable engineering knowledge.

**PulseDesk** solves this by combining automated HTTP health checks, noise-resistant incident detection (requiring 3 consecutive failures before opening an incident), race-safe incident lifecycle management, and an analytics dashboard in a single MERN-stack application.

---

## 2. Core Features

1. **Authentication & Multi-Tenant Isolation**
   - User registration and login with `bcrypt` password hashing and stateless JWT authentication.
   - All services, checks, and incidents are scoped strictly to the authenticated owner.
2. **Monitored Services Management**
   - Full CRUD for HTTP/HTTPS endpoints with configurable check interval (`intervalSeconds`), expected HTTP status code (`expectedStatus`), request timeout (`timeoutMs`), and active/paused state.
   - Immediate on-demand **Check Now** trigger for instant verification.
3. **Background Health-Check Worker**
   - `node-cron` scheduler checks active services whose check interval has elapsed, using `axios` with per-service timeouts and high-resolution latency measurement.
   - In-memory concurrency guard + atomic MongoDB operations prevent overlapping checks and duplicate incidents.
4. **Automatic Incident Lifecycle**
   - **Noise Reduction:** Services track `consecutiveFailures`. 1–2 failures transition status to `degraded` without opening an incident; the 3rd consecutive failure transitions status to `down` and auto-opens an incident.
   - **Duplicate Guard:** A MongoDB partial unique index `{ service: 1 }` where `status: 'open'` plus atomic `$setOnInsert` guarantees at most one open incident per service even under race conditions.
   - **Auto-Resolution:** A successful check resets `consecutiveFailures` to `0`, restores status to `up`, resolves any open incident, computes `durationMs`, and appends an `auto_resolved` timeline entry.
5. **Incident Timelines & Postmortems**
   - Chronological event log (`auto_opened`, `note`, `status_change`, `auto_resolved`, `postmortem_updated`).
   - Manual status toggling (resolve / reopen) and structured postmortem editor (`rootCause`, `impact`, `resolution`, `prevention`).
6. **Observability Dashboard & Analytics**
   - Summary KPIs: total services, up/degraded/down breakdown, overall uptime %, average response time, open incidents count, and MTTR.
   - Interactive Recharts visualizations for uptime/response trends and per-service latency history.
7. **Built-in Demo Flaky Endpoint**
   - `/demo/flaky` (and `/api/demo/flaky`) endpoint with toggleable failure state so evaluators can demonstrate the 3-failure incident auto-open and auto-resolve workflow on demand.
8. **Data Hygiene**
   - MongoDB compound indexes on `{ service: 1, checkedAt: -1 }` and a TTL index on `Check.checkedAt` (default 30 days) for bounded storage growth.

---

## 3. User Workflows

1. **Onboarding & Authentication:** User visits `/register`, creates an account, receives a JWT stored securely in client context/localStorage, and lands on the Dashboard.
2. **Adding a Service:** User navigates to **Services** -> **Add Service**, enters name, URL (e.g., `http://localhost:5000/demo/flaky`), interval (`30s`), expected status (`200`), and timeout (`5000ms`), and submits.
3. **Manual & Scheduled Checks:** The background cron worker polls due services automatically, or the user clicks **Check Now** on a service card/detail page to record a `Check` immediately.
4. **Incident Auto-Open (3-Strike Rule):** When the target endpoint returns 503 three times in a row, `consecutiveFailures` reaches `3`, service status becomes `down`, and an `open` incident appears on the Dashboard and Incidents page.
5. **Triage & Timeline Updates:** Engineer opens **Incident Detail**, adds investigation notes to the timeline, and monitors recovery.
6. **Auto-Resolve & Postmortem:** Once the endpoint returns `200`, the next check resets `consecutiveFailures` to `0`, auto-resolves the incident with calculated downtime (`durationMs`), and updates MTTR on the Dashboard. The engineer fills out the postmortem form (`rootCause`, `impact`, `resolution`, `prevention`) and saves.

---

## 4. Data Models (MongoDB / Mongoose)

### `User`
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `name` | String | Required, trimmed, 2–80 chars |
| `email` | String | Required, unique, lowercase, trimmed |
| `password` | String | Required, hashed via `bcrypt`, `select: false` |
| `createdAt` / `updatedAt` | Date | Managed by Mongoose `timestamps: true` |

### `Service`
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `name` | String | Required, trimmed, 2–100 chars |
| `url` | String | Required, valid `http://` or `https://` URL |
| `intervalSeconds` | Number | Required, default `60`, range `10`–`3600` |
| `expectedStatus` | Number | Required, default `200`, range `100`–`599` |
| `timeoutMs` | Number | Required, default `5000`, range `500`–`30000` |
| `owner` | ObjectId (`User`) | Required, indexed |
| `currentStatus` | String | Enum `['unknown', 'up', 'degraded', 'down']`, default `'unknown'` |
| `consecutiveFailures` | Number | Default `0`, min `0` |
| `isActive` | Boolean | Default `true` |
| `lastCheckedAt` | Date | Default `null` |
| `lastResponseTimeMs` | Number | Default `null` |
| `lastError` | String | Default `null` |

**Indexes:** `{ owner: 1, createdAt: -1 }`, `{ isActive: 1, lastCheckedAt: 1 }`

### `Check`
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `service` | ObjectId (`Service`) | Required, indexed |
| `status` | String | Enum `['up', 'down']`, required |
| `responseTimeMs` | Number | Required, min `0` |
| `statusCode` | Number | Default `null` |
| `error` | String | Default `null` |
| `checkedAt` | Date | Required, default `Date.now` |

**Indexes:** `{ service: 1, checkedAt: -1 }`, TTL index `{ checkedAt: 1 }` with `expireAfterSeconds: 2592000` (30 days)

### `Incident`
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `service` | ObjectId (`Service`) | Required, indexed |
| `owner` | ObjectId (`User`) | Required, indexed |
| `title` | String | Required |
| `status` | String | Enum `['open', 'resolved']`, default `'open'` |
| `severity` | String | Enum `['low', 'medium', 'high', 'critical']`, default `'high'` |
| `startedAt` | Date | Required, default `Date.now` |
| `resolvedAt` | Date | Default `null` |
| `durationMs` | Number | Default `null` |
| `timeline` | Array | `[{ type, message, createdBy, createdAt }]` |
| `postmortem` | Subdocument | `{ rootCause, impact, resolution, prevention, updatedAt }` |

**Indexes:**
- Partial unique index `{ service: 1 }` with `unique: true, partialFilterExpression: { status: 'open' }` (enforces single open incident per service at DB level)
- `{ owner: 1, status: 1, startedAt: -1 }`

---

## 5. API Overview

All responses use the envelope `{ success: boolean, data: any, message: string }`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API and MongoDB readiness check |
| `GET` | `/demo/flaky` (and `/api/demo/flaky`) | Public | Demo endpoint returning 200 or 503 based on mode/query |
| `GET` | `/api/demo/flaky/status` | Public | View current flaky endpoint mode |
| `POST` | `/api/demo/flaky/mode` | Public | Switch flaky mode (`up`, `down`, `flaky`) for live demo |
| `POST` | `/api/auth/register` | Public | Register a new user and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Bearer | Get authenticated user profile |
| `GET` | `/api/services` | Bearer | List services owned by user (with optional filters) |
| `POST` | `/api/services` | Bearer | Create a monitored service |
| `GET` | `/api/services/:id` | Bearer | Get service details and recent summary |
| `PUT` | `/api/services/:id` | Bearer | Update service configuration |
| `DELETE` | `/api/services/:id` | Bearer | Delete service and associated checks/incidents |
| `POST` | `/api/services/:id/check` | Bearer | Execute immediate manual health check |
| `GET` | `/api/services/:id/checks` | Bearer | Paginated check history and latency series |
| `GET` | `/api/incidents` | Bearer | List incidents (filter by status, service, pagination) |
| `GET` | `/api/incidents/:id` | Bearer | Get full incident details, timeline, and postmortem |
| `POST` | `/api/incidents/:id/notes` | Bearer | Append a timeline investigation note |
| `PATCH` | `/api/incidents/:id/status` | Bearer | Manually resolve or reopen an incident |
| `PUT` | `/api/incidents/:id/postmortem` | Bearer | Save or update incident postmortem |
| `GET` | `/api/dashboard/stats` | Bearer | Uptime %, avg response time, open incidents, MTTR, chart series |

---

## 6. Folder Structure

```text
PulseDesk/
├── .github/workflows/ci.yml
├── docs/
│   ├── PLAN.md
│   ├── TESTING.md
│   ├── CODE0_TASKS.md
│   ├── CODE0_LOG.md
│   └── screenshots/
├── backend/
│   ├── src/
│   │   ├── config/         # Env loader, MongoDB connection
│   │   ├── controllers/    # Express request/response handlers
│   │   ├── jobs/           # node-cron background worker
│   │   ├── middleware/     # Auth, Zod validator, central error handler, rate limits
│   │   ├── models/         # Mongoose schemas & indexes
│   │   ├── routes/         # Express route definitions
│   │   ├── services/       # Core business logic (auth, checks, incidents, dashboard)
│   │   ├── utils/          # AppError, apiResponse, asyncHandler, formatters
│   │   └── validators/     # Zod schemas for request validation
│   ├── tests/              # Jest + Supertest integration & unit suites
│   ├── app.js              # Express app factory
│   ├── server.js           # Process entrypoint & worker lifecycle
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable UI, layout, modals, charts, skeletons, toasts
│   │   ├── context/        # AuthContext, ThemeContext, ToastContext
│   │   ├── hooks/          # Custom hooks (polling, debouncing, async data)
│   │   ├── pages/          # Login, Register, Dashboard, Services, ServiceDetail, Incidents, IncidentDetail
│   │   ├── services/       # Axios client & domain API modules
│   │   └── utils/          # Formatting helpers (duration, dates, status badges)
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── docker-compose.yml
├── .env.example
├── .gitignore
├── LICENSE
└── README.md
```

---

## 7. Test Plan

1. **Automated Backend Tests (`Jest` + `Supertest` + `mongodb-memory-server`)**
   - **Auth Suite:** Register success, duplicate email conflict (409), password excluded from response, login success/failure (401), protected route rejection without/with malformed token.
   - **Service CRUD & Validation Suite:** Create service, reject invalid URL / out-of-range interval / bad ObjectId (400), enforce owner isolation (404/403 across users), update and cascade delete checks & incidents.
   - **Health Check & Incident Engine Suite:**
     - 1st and 2nd consecutive failures mark service `degraded` with 0 open incidents.
     - 3rd consecutive failure marks service `down` and auto-opens 1 incident with `auto_opened` timeline entry.
     - 4th+ failures increment counter without creating duplicate open incidents.
     - Concurrent check race simulation (`Promise.all` at threshold) produces strictly 1 open incident.
     - Recovery check resets `consecutiveFailures` to 0, marks service `up`, auto-resolves open incident, calculates `durationMs`, and adds `auto_resolved` timeline entry.
     - Manual note addition, status update, and postmortem persistence.
   - **Dashboard Stats Suite:** Verify uptime %, average response time, open incidents count, MTTR across resolved incidents, and owner scoping.
2. **Frontend Build & Lint Verification**
   - ESLint + Prettier checks across backend and frontend.
   - `vite build` production bundle verification with zero errors.
3. **End-to-End & Manual QA (`docs/TESTING.md`)**
   - Live browser walkthrough against running backend + frontend + MongoDB using `/demo/flaky` to trigger 3 failures, inspect charts, add timeline notes, recover service, save postmortem, toggle dark mode, and verify zero console errors.
