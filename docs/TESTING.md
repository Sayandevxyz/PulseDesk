# PulseDesk — Testing & QA Report

## 1. Automated Verification Summary

### Backend Test Suite (`Jest` + `Supertest` + `mongodb-memory-server`)
Executed via `cd backend && npm test` (`jest --runInBand --forceExit`):

- **Suites:** 8 passed, 8 total
- **Tests:** 34 passed, 34 total
- **Execution Time:** 59.49s (in-band against MongoDB 7.0.24 in-memory instance)

| Suite | Scope Covered | Result |
| --- | --- | --- |
| `tests/auth.test.js` | User registration, password exclusion, duplicate email (`409`), validation (`400`), login (`200`/`401`), Bearer route protection (`401`) | Passed |
| `tests/services.test.js` | Owner-scoped service CRUD, cascade delete, public-URL validation (`400`), manual `Check Now`, paginated check history | Passed |
| `tests/incidents.test.js` | 3-consecutive-failure threshold, no duplicate open incident, `Promise.all` race-condition concurrency guard, auto-resolve + `durationMs`, subsequent outage cycle, reopen conflict (`409`), `ECONNABORTED` critical timeout incident, notes, manual status toggle, postmortem | Passed |
| `tests/dashboard.test.js` | Dashboard KPIs (uptime %, avg latency, open/resolved counts, MTTR), time trend buckets, `/demo/flaky` mode toggling | Passed |
| `tests/worker.test.js` | `node-cron` worker `runDueChecks()` scheduling (active due vs paused vs recently checked) and 3-failure auto-open via worker | Passed |
| `tests/demo.test.js` | Demo service state, `/demo` and `/api/demo` aliases, `flaky` 2/3 failure policy, shared Zod validation envelope | Passed |
| `tests/env.test.js` | `FAILURE_THRESHOLD` integer validation fallback and production 32-byte `JWT_SECRET` enforcement | Passed |
| `tests/publicUrl.test.js` | SSRF public-IP validation, private/loopback IP rejection, DNS lookup blocking, and redirect/proxy bypass prevention | Passed |

### Linting, Formatting & Production Build
- `cd backend && npm run lint` (`eslint .`) -> **Passed (0 errors, 0 warnings)**
- `cd backend && npm run format:check` (`prettier --check .`) -> **Passed**
- `cd frontend && npm run lint` (`eslint .`) -> **Passed (0 errors, 0 warnings)**
- `cd frontend && npm run format:check` (`prettier --check .`) -> **Passed**
- `cd frontend && npm run build` (`vite build`) -> **Passed (540 modules bundled in 15.38s)**

---

## 2. Live End-to-End Integration Walkthrough (Earlier Dev Run + UI Screenshots)

Executed earlier against live `backend/server.js` (`:5000`), `frontend` Vite dev server (`:5173`), and MongoDB `7.0.24` (UI screenshots captured in `docs/screenshots/dashboard.png`, `services.png`, `incident-detail.png`, and `dark-mode.png`):

| Step | Workflow | Expected Outcome | Observed Result | Status |
| --- | --- | --- | --- | --- |
| 1 | `GET /api/health` via Vite proxy | `200`, database connected | `200`, `status: 'ok'`, `database: 'connected'` | Passed |
| 2 | `POST /api/auth/register` | `201`, JWT returned | `201`, `success: true`, token issued | Passed |
| 3 | `POST /api/services` targeting `/demo/flaky` | `201`, status `unknown` | `201`, `currentStatus: 'unknown'` | Passed |
| 4 | Manual `Check Now` #1 & #2 against failing `/demo/flaky` | Status `degraded`, `consecutiveFailures` 1 -> 2, 0 incidents | `degraded`, fails `1` and `2`, `incidentAction: null` | Passed |
| 5 | Manual `Check Now` #3 against failing `/demo/flaky` | Status `down`, `consecutiveFailures: 3`, 1 open incident | `down`, fails `3`, `incidentAction: 'auto_opened'` | Passed |
| 6 | `GET /api/incidents?status=open` & `POST /api/incidents/:id/notes` | 1 open incident; note added (`201`) | 1 open incident; `201`, timeline length increased to 2 | Passed |
| 7 | `POST /api/demo/flaky/mode` (`up`) + recovery `Check Now` | Status `up`, incident auto-resolved | `up`, `incidentAction: 'auto_resolved'` | Passed |
| 8 | `PUT /api/incidents/:id/postmortem` | `200`, postmortem persisted | `200`, `rootCause` & fields saved | Passed |
| 9 | `GET /api/dashboard/stats?window=24h` | Updated uptime %, avg latency, 0 open, 1 resolved, MTTR | `200`, `overallUptimePct: 25`, `avgResponseTimeMs: 14`, `mttrMs: 157` | Passed |

---

## 3. Manual Verification & Docker Notes

- **Docker Compose:** Not executed during final verification because Docker Desktop daemon is not running in the local environment; `docker compose config` validation requires `JWT_SECRET` (fail-closed behavior verified in `docs/CODE0_LOG.md` Entry 5).
- **UI & Dark Mode:** Verified visually via captured screenshots (`dashboard.png`, `services.png`, `incident-detail.png`, `dark-mode.png`). Automated Chrome DevTools console check was not executed because Chrome remote debugging (`DevToolsActivePort`) was inactive.
