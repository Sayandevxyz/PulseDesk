# Code0 (`frigga.code0`) VS Code Tasks Checklist

Run these 5 real tasks inside VS Code using the **Code0** (`frigga.code0`) extension, capture screenshots of the sessions, and fill in [CODE0_LOG.md](./CODE0_LOG.md) with your actual prompts, observations, and verification notes.

---

## Task 1 — Explain the Incident Auto-Open Service
- **Target files:** `backend/src/services/incidentService.js`, `backend/src/services/checkService.js`, `backend/src/models/Incident.js`
- **Goal:** Ask Code0 to walk through how `executeServiceCheck` and `ensureOpenIncident` work together to enforce the 3-consecutive-failure rule and auto-resolve incidents on recovery.
- **Suggested prompt:**
  > Explain how `executeServiceCheck` in `backend/src/services/checkService.js` and `ensureOpenIncident` / `resolveOpenIncident` in `backend/src/services/incidentService.js` collaborate to enforce the 3-failure threshold and compute `durationMs` on recovery. Highlight any subtle edge cases.
- **What to verify independently:** Confirm the threshold reads `env.failureThreshold` (`3`), `consecutiveFailures` increments via atomic `$inc`, and `durationMs` is derived from `resolvedAt - startedAt`.

---

## Task 2 — Generate Additional Jest Tests for Incident Logic
- **Target files:** `backend/tests/incidents.test.js`, `backend/src/services/incidentService.js`
- **Goal:** Ask Code0 to suggest or generate edge-case Jest tests (e.g., reopening a resolved incident when another incident is already open returns `409`, or timeout errors via `ECONNABORTED` open an incident with `'critical'` severity).
- **Suggested prompt:**
  > Looking at `backend/tests/incidents.test.js` and `backend/src/services/incidentService.js`, write two additional Jest test cases: (1) reopening a resolved incident when an open incident already exists for the same service returns 409, and (2) Axios timeout errors (`ECONNABORTED`) trigger incident auto-open after 3 consecutive failures.
- **What to verify independently:** Run `npm test` inside `backend/` after adding or reviewing the generated tests and confirm all suites pass without mocking away Mongoose validation.

---

## Task 3 — Debug & Analyze a Duplicate-Incident Race Condition
- **Target files:** `backend/src/services/incidentService.js`, `backend/src/models/Incident.js`, `backend/src/jobs/monitorWorker.js`
- **Goal:** Ask Code0 to analyze what would happen if two worker ticks or manual "Check Now" requests crossed `consecutiveFailures >= 3` at the exact same millisecond, and how the current architecture guards against duplicates.
- **Suggested prompt:**
  > Suppose two concurrent requests call `executeServiceCheck` on the same service at `consecutiveFailures === 2`. Trace the race condition in `checkService.js`, `incidentService.js`, and `Incident.js`, explain how the partial unique index and `E11000` handler prevent duplicate open incidents, and check whether any edge case remains.
- **What to verify independently:** Check the partial index definition in `backend/src/models/Incident.js` (`partialFilterExpression: { status: 'open' }`) and run the concurrency test in `backend/tests/incidents.test.js`.

---

## Task 4 — Audit Service-Layer Separation & Refactoring Opportunities
- **Target files:** `backend/src/controllers/demoController.js`, `backend/src/controllers/serviceController.js`, `backend/src/services/serviceService.js`
- **Goal:** Ask Code0 to inspect controller-to-service boundaries (for example, `demoController.js` currently holds in-memory `demoState` and validation inline, or review `serviceController.js` -> `serviceService.js`) and recommend or apply a clean service-layer extraction.
- **Suggested prompt:**
  > Review `backend/src/controllers/demoController.js` and `backend/src/controllers/serviceController.js`. Refactor `demoController.js` so its state and mode-switching logic live cleanly in a dedicated `demoService` (or verify `serviceController.js` has zero business logic leakage), preserving our `{ success, data, message }` response contract.
- **What to verify independently:** Run `npm run lint` and `npm test` in `backend/` after any refactor to verify zero regressions.

---

## Task 5 — Security Review of Auth Middleware & Validators
- **Target files:** `backend/src/middleware/authMiddleware.js`, `backend/src/services/authService.js`, `backend/src/middleware/rateLimiter.js`, `backend/app.js`
- **Goal:** Have Code0 perform a security review covering JWT verification, secret handling, `select: false` password projection, CORS configuration, rate limiting, and error message leakage.
- **Suggested prompt:**
  > Perform a security review of `backend/src/middleware/authMiddleware.js`, `backend/src/services/authService.js`, and `backend/app.js`. Check for JWT algorithm/expiry issues, password leakage, timing or enumeration vectors, CORS/helmet misconfigurations, and rate-limiting gaps. List concrete findings by severity.
- **What to verify independently:** Check every finding Code0 raises against the actual code and test `GET /api/auth/me` with expired/malformed tokens before applying any fix.
