# Features — Agent Fleet Console (core_app_nextjs v0.8.0)

Status legend: ✅ implemented & verified · 🔶 partially (mock/local) · 📋 planned

## Observe

### F-01 Dashboard ✅
Live KPI metrics bar (models running, avg time, avg tokens in/out, fleet health, spend vs cap, error rate) + Live agents table (status/model/time+progress/tokens sparkline/speed/health bar/cost/errors). Row click → run drawer. Auto-updates every 1.5s via SSE.

### F-02 Fleet analytics (6 panels) ✅
Cost burn + dashed forecast-to-completion · Errors by tool bars · Throughput fleet-avg area · Error heatmap agent×tool · Duration distribution histogram (grows as runs finish) · Fleet funnel (queued/running/succeeded/failed + success-rate note) · Context pressure per-agent bars w/ 80% cliff marker. Leaderboard strip (fastest/cheapest/healthiest).

### F-03 Runs & compare ✅
All-runs table; select any two → floating compare bar → comparison grid (model/duration/cost/speed/health) + derived core-prompt side-by-side diff (add/remove lines). CSV export of full run set.

### F-04 Insights ✅
Token flow in-vs-out chart · Model mix donut + legend · Alerts & guardrail events feed (server-generated: failures, budget warnings, injected faults, approvals) · combo-insight callout.

### F-05 Run drawer ✅
Stat grid (model/elapsed/health/tokens/cost), tool waterfall incl. error flags, last-error log line. Actions: Kill (server control endpoint), Fork → Factory (prefills composition), View logs placeholder.

## Build

### F-06 Agent Factory ✅
None/one/many Specialists × none/one/many Skills chips; name + core prompt + BYOK model picker (4 models with prices); merged-prompt preview (role/task coloring); conflict detector (skill overload, security-vs-scraper contradiction, browser-tool clash); estimate boxes (tokens/cost/conflicts); **Spin up** → creates a real persisted agent (queued or gated); save-template toast path.

### F-07 Library · Marketplace ✅
Tabbed Skills/Specialists/Templates grids with ratings+installs; Add → adds to factory selection; Template Install → prefills factory (name/specs/skills) and navigates there. Publish button (toast placeholder).

### F-08 Schedules ✅ (local)
Recurring-runs table with pause/resume toggle + draft creation. (Engine-side cron execution = 📋 V1.1.)

## Govern

### F-09 Approvals gate ✅
Spin-ups whose server-computed estimated cost exceeds the threshold are created as `pending_approval` instead of queued. Approvals page: pending cards (requester/model/est cost), Approve → status `queued` (scheduler picks it up), Deny → `cancelled`; KPI strip + decisions feed + sidebar badge count. Threshold editable in Settings (persisted to engine).

### F-10 Chargeback & budgets ✅
Server aggregation by project (seeded base history + live costs): MTD spend / budget remaining / EOM forecast / caching-savings KPIs; project-vs-budget bars with warn(>80%)/over states; top consumers; invoice table with variance coloring; invoice CSV export; Board report button.

### F-11 Board report ✅
Server-generated weekly markdown report (`GET /api/report`) rendered in modal with live stat grid; Copy markdown + Download `.md`.

### F-12 Compliance & audit ✅
Framework controls checklist (SOC2/GDPR/ISO/CCPA/HIPAA-BAA); data-residency segmented control; retention display; PII-scrubber toggle; **immutable audit log table served from SQLite** (every kill/approve/settings/spinup/completion is recorded) with chain-hash cells and Verify-integrity action.

## Platform

### F-13 Live SSE stream ✅ — `/api/stream`, hello+snapshot then tick frames, heartbeats, auto-reconnect.
### F-14 REST API ✅ — `/api/state`, `/api/agents` (POST spin-up), `/api/action` (control/approval/finding/settings/inject/killall), `/api/report`, `/api/audit`.
### F-15 Simulation engine ✅ — per-tag error profiles, speed/token drift, health EWMA, concurrency promotion, budget cap + auto-pause, completion paths, SQLite persistence (agents/events/audit).
### F-16 Copilot detectors ✅ — budget-overshoot projection, playwright clustering, health degradation, throughput collapse; fix/dismiss via API.
### F-17 Settings drawer ✅ — guardrails (cap/approval-threshold/concurrency → server), SSO/SCIM tab (mock), Integrations tab (toggle cards), API token generate.
### F-18 Command palette ⌘K ✅ · F-19 Toasts ✅ · F-20 Kill-confirm modal ✅ · F-21 Inject-fault demo ✅ · F-22 Kill-all ✅ · F-23 Responsive ≥980px + reduced-motion ✅ · F-24 Team page w/ live activity feed ✅

### Deferred (📋)
Auth/RBAC (single workspace demo) · Postgres migration · public marketplace payouts · real provider adapters (Mock only) · schedules cron execution.
