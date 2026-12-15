# PulseDesk — Testing & QA Report

## 1. Automated Verification Summary

### Backend Test Suite (`Jest` + `Supertest` + `mongodb-memory-server`)
Executed via `cd backend && npm test` (`jest --runInBand --forceExit`):

- **Suites:** 8 passed, 8 total
- **Tests:** 40 passed, 40 total
- **Execution Time:** 51.25s (in-band against MongoDB 7.0.24 in-memory instance)

| Suite | Scope Covered | Result |
| --- | --- | --- |
| `tests/auth.test.js` | User registration, password exclusion, duplicate email (`409`), validation (`400`), login (`200`/`401`), Bearer route protection (`401`) | Passed |
| `tests/services.test.js` | Owner-scoped service CRUD, cascade delete, `ALLOW_PRIVATE_TARGETS` false/true URL validation (`400` vs `201`), manual `Check Now`, paginated check history | Passed |
| `tests/incidents.test.js` | 3-consecutive-failure threshold, no duplicate open incident, `Promise.all` race-condition concurrency guard, auto-resolve + `durationMs`, subsequent outage cycle, reopen conflict (`409`), `ECONNABORTED` critical timeout incident, notes, manual status toggle, postmortem | Passed |
| `tests/dashboard.test.js` | Dashboard KPIs (uptime %, avg latency, open/resolved counts, MTTR), time trend buckets, `/demo/flaky` mode toggling | Passed |
| `tests/worker.test.js` | `node-cron` worker `runDueChecks()` scheduling (active due vs paused vs recently checked) and 3-failure auto-open via worker | Passed |
| `tests/demo.test.js` | Demo service state, `/demo` and `/api/demo` aliases, `flaky` 2/3 failure policy, shared Zod validation envelope | Passed |
| `tests/env.test.js` | `FAILURE_THRESHOLD` integer fallback, production 32-byte `JWT_SECRET` enforcement, and `ALLOW_PRIVATE_TARGETS` defaults & strict boolean parsing | Passed |
| `tests/publicUrl.test.js` | SSRF public-IP validation, private/loopback blocking when `ALLOW_PRIVATE_TARGETS=false`, localhost/`127.0.0.1` permission when `ALLOW_PRIVATE_TARGETS=true`, DNS lookup & redirect checks | Passed |

### Linting, Formatting & Production Build
- `cd backend && npm run lint` (`eslint .`) -> **Passed (0 errors, 0 warnings)**
- `cd backend && npx prettier --check --end-of-line auto .` -> **Passed** (note: `npm run format:check` passes on LF checkouts/CI; `--end-of-line auto` handles Windows `core.autocrlf=true` working-tree CRLF checkouts)
- `cd frontend && npm run lint` (`eslint .`) -> **Passed (0 errors, 0 warnings)**
- `cd frontend && npm run format:check` (`prettier --check .`) -> **Passed**
- `cd frontend && npm run build` (`vite build`) -> **Passed (540 modules bundled in 17.34s)**

---

## 2. Live `/demo/flaky` End-to-End Flow (`ALLOW_PRIVATE_TARGETS` default `true` in development)

Executed against running local `backend` (`npm run dev:memory` on `:5000`, `NODE_ENV=development`, `ALLOW_PRIVATE_TARGETS` default `true`):

| Step | Action | Expected Outcome | Observed Result | Status |
| --- | --- | --- | --- | --- |
| 1 | `POST /api/auth/register` | `201`, JWT returned | `201`, `success: true` | Passed |
| 2 | `POST /api/services` with `http://localhost:5000/demo/flaky` | `201`, status `unknown` | `201`, `currentStatus: 'unknown'` | Passed |
| 3 | `POST /api/demo/flaky/mode` (`down`) | `200`, mode `down` | `200`, `mode: 'down'` | Passed |
| 4 | `POST /api/services/:id/check` x 2 | `degraded`, `consecutiveFailures` 1 -> 2, `incidentAction: null` | `degraded`, `fails: 1` then `2`, `incidentAction: null` | Passed |
| 5 | `POST /api/services/:id/check` (3rd failure) | `down`, `consecutiveFailures: 3`, `incidentAction: 'auto_opened'` | `down`, `fails: 3`, `incidentAction: 'auto_opened'` | Passed |
| 6 | `GET /api/incidents?status=open` | 1 open incident | `1 open Demo Flaky API unreachable` | Passed |
| 7 | `POST /api/demo/flaky/mode` (`up`) + recovery `Check Now` | `up`, `consecutiveFailures: 0`, `incidentAction: 'auto_resolved'` | `up`, `fails: 0`, `incidentAction: 'auto_resolved'`, `durationMs: 111` | Passed |

---

## 3. Manual Verification & Docker Notes

- **Docker Compose (`docker compose up -d --build`):** Verified on Docker Desktop (`29.6.2`): updated the `mongo` healthcheck timeout and `start_period` (`20s`) in `docker-compose.yml` after `mongosh` cold execution (~8.3s) exceeded the prior `5s` timeout, rebuilt images, and verified `pulsedesk-mongo` (`healthy`), `pulsedesk-backend`, and `pulsedesk-frontend`. Confirmed `GET http://localhost:5000/api/health` (`200`, `database: "connected"`), `GET http://localhost:8080/api/health` (`200` via Nginx proxy), `GET http://localhost:8080/` (`200`), unauthenticated `GET http://localhost:8080/api/services` (`401`), `POST http://localhost:8080/api/auth/register` (`201`), and `GET http://localhost:8080/api/dashboard/stats` (`200`), then cleaned up containers and volumes with `docker compose down -v`.
- **UI & Dark Mode:** Screenshots (`dashboard.png`, `services.png`, `incident-detail.png`, `dark-mode.png`) were captured from the running frontend; automated Chrome DevTools console check was not executed in this environment because Chrome remote debugging (`DevToolsActivePort`) was inactive.
