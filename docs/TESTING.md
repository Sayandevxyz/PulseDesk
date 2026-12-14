# PulseDesk — Testing & QA Report

## 1. Automated Verification Summary

### Backend Test Suite (`Jest` + `Supertest` + `mongodb-memory-server`)
Executed via `cd backend && npm run test:coverage`:

- **Suites:** 5 passed, 5 total
- **Tests:** 15 passed, 15 total
- **Coverage:** 84.73% Statements · 85.03% Lines · 81.92% Functions · 56.91% Branches
- **Execution Time:** 30.66s (in-band against MongoDB 7.0.24 in-memory instance)

| Suite | Scope Covered | Result |
| --- | --- | --- |
| `tests/auth.test.js` | User registration, password exclusion, duplicate email (`409`), validation (`400`), login (`200`/`401`), Bearer route protection (`401`) | Passed (5/5) |
| `tests/services.test.js` | Owner-scoped service CRUD, cascade delete, Zod URL/interval/ObjectId validation (`400`), manual `Check Now`, paginated check history | Passed (3/3) |
| `tests/incidents.test.js` | 3-consecutive-failure threshold, no duplicate open incident, `Promise.all` race-condition concurrency guard, auto-resolve + `durationMs`, subsequent outage cycle, notes, manual status toggle, postmortem | Passed (3/3) |
| `tests/dashboard.test.js` | Dashboard KPIs (uptime %, avg latency, open/resolved counts, MTTR), time trend buckets, `/demo/flaky` mode toggling | Passed (2/2) |
| `tests/worker.test.js` | `node-cron` worker `runDueChecks()` scheduling (active due vs paused vs recently checked) and 3-failure auto-open via worker | Passed (2/2) |

### Linting, Formatting & Production Build
- `cd backend && npm run lint` (`eslint .`) -> **Passed (0 errors, 0 warnings)**
- `cd backend && npm run format:check` (`prettier --check .`) -> **Passed**
- `cd frontend && npm run lint` (`eslint .`) -> **Passed (0 errors, 0 warnings)**
- `cd frontend && npm run format:check` (`prettier --check .`) -> **Passed**
- `cd frontend && npm run build` (`vite build`) -> **Passed (540 modules bundled in 8.76s)**

---

## 2. Live End-to-End Integration Walkthrough (Backend + Vite Proxy + MongoDB)

Executed against live `backend/server.js` (`:5000`), `frontend` Vite dev server (`:5173`), and MongoDB `7.0.24`:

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

## 3. Manual Browser UI QA Checklist

> **Note:** Interactive Chrome DevTools inspection was skipped during automation because Chrome remote debugging (`DevToolsActivePort`) was not active in the local environment. Complete the visual UI checklist below in your browser while capturing screenshots for `docs/screenshots/`.

- [ ] Visit `/register`, test invalid input validation (error appears only after blur/submit), and register an account.
- [ ] Visit `/login`, verify Show/Hide password toggle and sign-in redirect to `/`.
- [ ] Toggle Dark Mode in the top header and verify charts, tables, dialogs, and scrollbars render cleanly without contrast issues.
- [ ] On `/services`, click **+ Add Service**, click **Use /demo/flaky**, and submit the modal dialog (`Esc` and backdrop click also dismiss cleanly).
- [ ] Trigger **Check Now** 3 times on `Demo Flaky API` and confirm toast messages, `1/3 -> 2/3 -> 3/3` failure badges, and automatic incident creation.
- [ ] Open `/incidents` and click into the open incident; add a timeline note and verify chronological rendering.
- [ ] Switch Demo Target mode to **Healthy (200)**, run **Check Now**, and verify the incident auto-resolves with downtime duration and updates MTTR on `/`.
- [ ] Save a Postmortem (`Root Cause`, `Impact`, `Resolution`, `Prevention`) and verify persistence after page reload.
- [ ] Open `/services/:id` and confirm the Recharts response-time chart and paginated check history table render cleanly on desktop and mobile widths.
- [ ] Verify browser DevTools Console has zero errors across all pages.
