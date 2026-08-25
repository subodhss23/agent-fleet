# Todolist — Agent Fleet Console

## ✅ Done (v0.8.0)
- [x] Scaffold Next.js 14 app, ported prototype CSS 1:1
- [x] SQLite layer via `node:sqlite` (agents/events/audit) + auto-seed
- [x] Simulation engine: tick loop, per-tag error profiles, health EWMA, completions → success/failed, durations ledger, concurrency promotion, budget cap + auto-pause
- [x] SSE stream (`/api/stream`) + snapshot endpoint, heartbeats, reconnect-safe
- [x] Spin-up API with server-side estimate + **approval gate** (`pending_approval`)
- [x] Control API: pause / resume / kill / re-run (+ audit rows)
- [x] Approvals page wired end-to-end (approve→queued, deny→cancelled)
- [x] Copilot detectors (4 rules) + fix/dismiss API + findings UI
- [x] Dashboard analytics ×6 panels (cost+forecast, err bars, throughput, heatmap, duration hist, funnel, context pressure)
- [x] Runs & compare with 2-select diff + CSV export
- [x] Insights (token flow, model mix donut, leaderboards, alerts feed)
- [x] Chargeback & budgets page + invoice CSV export
- [x] Board report (server markdown + modal + copy/download)
- [x] Compliance center w/ SQLite-backed audit table + verify animation
- [x] Library · Marketplace tabs (Add → factory selection; template install prefills)
- [x] Schedules table (pause/resume local) · Team activity (server events)
- [x] Settings drawer (cap/threshold/concurrency → engine; SSO/Integrations/Tokens mock tabs)
- [x] ⌘K palette, toasts, kill-confirm modal, inject-fault demo, kill-all
- [x] Docs suite (this folder) + `npm run build` green + live curl verification

## 🔶 In progress
- [ ] Auth.js session + workspace scoping column `ws_id` (schema ready to alter)
- [ ] Findings persisted to SQLite across restarts
- [ ] Marketplace Add persistence (currently session-only)

## 📋 Next up (small)
- [ ] Run drawer: real event log from `events` table (already persisted)
- [ ] Search inputs on Runs page (server filter param)
- [ ] Webhook dispatch on run.finished (HMAC like spec §F-SET-03)
- [ ] `?theme=light` token swap
- [ ] Dockerfile + Fly config in-repo

## 📋 Bigger bets
- [ ] Postgres/Turso driver behind `lib/db.js` interface
- [ ] Real provider adapters (OpenAI/Anthropic streaming) behind `ProviderAdapter`
- [ ] Public marketplace + payouts (Stripe Connect)
- [ ] Scheduled runs executed by engine cron
- [ ] Multi-workspace RBAC UI (roles already modeled in docs)
