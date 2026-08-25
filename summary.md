# Summary — Agent Fleet Console (core_app_nextjs v0.8.0)

**What:** the working implementation of the Agents Visibility Dashboard — a composable Agent Factory plus a live fleet-observability console, running as a single Next.js app with real server-side state, SQLite persistence and SSE streaming telemetry. UI is a faithful port of the approved dark prototype.

**Stack:** Next.js 14 App Router · React 18 · plain CSS (ported tokens) · SQLite via Node built-in `node:sqlite` · in-process simulation engine · SSE · zero external runtime deps beyond Next/React.

**The moving parts**

```
Engine tick (1.5s): step agents (token drift, tool errors by tag profile,
health EWMA) → promote queued (concurrency cap) → completions (success/failed,
durations ledger) → series push (cost/histIn/histOut/histSpeed) → copilot scan
(÷4 ticks) → persist flush (÷8 ticks) → broadcast snapshot over SSE.
```

Clients render KPIs/charts from snapshots; commands (spin-up, pause/resume/kill, approve/deny, finding fix/dismiss, settings, inject fault, kill-all) POST to REST endpoints that mutate engine state, write audit rows to SQLite, and broadcast.

**Pages (12):** Dashboard · Runs & compare · Insights · Fleet Copilot · SLAs & budgets · Agent Factory · Library · Marketplace · Schedules · Team & activity · Approvals · Chargeback & budgets · Compliance & audit (+ Settings drawer, ⌘K palette, board-report modal).

**Enterprise highlights:** approval gate on expensive runs · chargeback/budgets with invoice CSV · immutable audit log with chain-hash verify · SSO/SCIM + integrations tabs · guardrails (cap, concurrency, thresholds) enforced server-side.

**Docs in this folder:** `features.md` (F-01…F-24 w/ status) · `technical_design.md` · `errors.md` (AF-codes + gotchas) · `todolist.md` · `testcases.md` (TC-A/U/SEC) · `instructions.md` · this file · root `changelog.md`.

**Verify in one line:**
```bash
npm install && npm run dev   # open http://localhost:3102 — numbers move immediately
```
