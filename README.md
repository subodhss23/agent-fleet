# Agent Fleet

**Mission control for autonomous agents.** Learn the loop, compile prompts you can read, version them like code, watch every tool call land, and kill runaway spend before it becomes a story in the retro.

![Agent Fleet flight deck](public/screenshots/deck.png)

Agent Fleet is a learning + operations console for people who build AI agents. It is opinionated about one thing: an agent without a flight recorder is a rumour with an API key. The app gives you the full loop — **learn → build → run → govern** — in one local-first Next.js app with a live simulation engine, real persistence and zero provider keys required.

> **Honest disclosure:** the local engine simulates model and tool execution (token counts, tool calls, costs) so you can learn and demo without burning real money. The surfaces around it are real: prompt compiler, linter, versions and diffs, guardrails, approval gates, flight recorder, budgets, hash-chained audit. Real provider adapters are the next chapter, not a hidden claim.

---

## The four loops

| | | |
|---|---|---|
| **Learn** | **Build** | **Run + govern** |
| Flight School: 12 lessons across Foundations, Build, Run and Scale. Interactive checkpoints and drills that put you inside the product. First 3 free, the rest Fleet Pro. | Hangar + Studio: pick a model, one primary role, skills, tools and guardrails. The compiler renders the exact system prompt with token count, projected cost and context pressure — and a linter catches contradictions before they cost you. | Flight deck with live radar, black-box runs with a flight-recorder timeline, a wind tunnel for safe tests, analytics, approval gates, chargeback and a tamper-evident audit chain. |

### Studio — the prompt is the product

![Agent Studio with compiled prompt](public/screenshots/studio.png)

Every save becomes a version. Every version has a note and a diff. Restoring a version writes a new one — nothing is destroyed. The right rail is not decoration: it is the literal string the agent receives, section by section.

### Flight school — learn by flying

![Flight school curriculum](public/screenshots/academy.png)

The lessons are written for engineers, not content farms. You will read the loop, then compile a prompt, red-team it in the wind tunnel, read the flight recorder, kill a runaway and roll a version back.

### Wind tunnel — break it on purpose

![Wind tunnel run with result](public/screenshots/playground.png)

A safe dyno: same compiled prompt, same tool policies, synthetic engine, real recorder entry. There is a red-team toggle that appends an indirect prompt-injection payload so you can watch what the agent does with hostile data.

### Black box — every run, every tool call

![Run drawer with flight recorder](public/screenshots/run-drawer.png)

Prompt snapshot, token counts, tool calls with durations and failures, the deliverable, and the kill/pause/rerun controls. Two runs can be compared side by side, including a prompt diff.

### Light mode, because 2am exists

![Paper chart light theme](public/screenshots/deck-light.png)

A real paper-chart light theme — not an inverted dark one. The preference is stored locally and applied before first paint.

---

## Quick start

Requirements: **Node.js ≥ 22.5** (uses the built-in `node:sqlite` driver) and npm.

```bash
cd agent-fleet
npm install
npm run dev
```

Open **http://localhost:3102** and click **Enter the demo fleet**. No keys, no email, no card.

The database is created and seeded on first request at `data/agentfleet.db`. To start over:

```bash
npm run reset-db   # stop the dev server first, or just delete data/agentfleet.db*
```

### Verify it works

With the dev server running:

```bash
npm run smoke      # 30+ checks: auth, pages, APIs, create/update/version/restore/archive, approvals, academy gates, audit chain
```

### Production build

```bash
npm run build
npm run start      # http://localhost:3102
```

For a private production deployment, configure real Google OAuth (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`). Without it, the demo sign-in remains available — intended only for an intentionally public demo. The `AF_AUTO_LOGIN_EMAIL` screenshot bypass is disabled in production by design.

---

## What's inside

**Observe**
- Live flight deck: fleet KPIs, radar with per-agent blips, live runs, mission feed, copilot findings, spend/throughput charts.
- Runs / black box: every run, filterable, with a drawer containing the flight recorder, prompt snapshot, deliverable, controls and two-run comparison.
- Analytics: cost per success, success rate, model mix, errors by tool, agent × tool heatmap, duration distribution, daily green rate, per-project budget bars, leaderboard.
- Copilot findings: budget projections, tool-error clusters, health decay, context cliffs — with one-click remediation.

**Build**
- Hangar with search, project filter, archived view, clone and archive.
- Studio: identity, model picker (5 models with real pricing), primary role (12 specialists), skills (16), tools (8 with risk + policy), guardrails (budget, output ceiling, approval threshold, wall clock, human-in-loop, filesystem writes, domain allowlist, output contract).
- Live compiled prompt preview, token estimate, projected run cost, context pressure, and a linter that flags contradictions, missing tools, prompt soup and context hogs.
- Version history with line diffs and restore. Duplicate. Archive/restore.

**Run**
- Live SSE telemetry every 2s; concurrency slots, daily spend cap, ambient traffic toggle.
- Wind tunnel with task presets, prompt-injection red-team toggle, streaming tool events and a generated deliverable.

**Govern**
- Approval gate: estimates above the workspace threshold are created `pending_approval` and cannot start until approved.
- Budgets & chargeback: project spend vs budget, forecast, invoice CSV, board report markdown.
- Audit: SHA-256 hash-chained entries for every create/update/kill/approval/settings change, with chain verification.
- Compliance mapping (SOC 2 / GDPR / ISO / CCPA / HIPAA-as-applicable), retention, residency and PII scrubber controls.
- Settings: guardrails, data policy, integrations (Google/Stripe/PostHog status), provider pricing, plan, appearance.

**Product**
- Google sign-in when configured, one-click demo session when not.
- Fleet Pro paywall on lesson 4+; Stripe Checkout when keys are present, simulated upgrade otherwise.
- PostHog-ready analytics (no key, no tracking).
- First-run product tour, replayable; ⌘K command palette; toasts; light/dark; reduced-motion support; responsive down to 390px.
- Seed data: 6 agents, ~30 runs, live telemetry, a pending approval, 2 completed lessons.

---

## Stack

| Layer | Choice | Why |
|---|---|---|
| App | Next.js 14 App Router, React 18, plain JS | One deployable, server components for lesson/auth gating, route handlers for REST + SSE |
| Styling | Hand-written CSS design system, self-hosted Space Grotesk + JetBrains Mono | A distinct mission-control identity; no Tailwind class soup; no external font CDN |
| Engine | In-process simulation runtime on `globalThis` | Survives dev HMR, one writer, zero queue infrastructure at this scale |
| Live data | Server-Sent Events | Server→client only, native reconnect, plain HTTP |
| Persistence | SQLite via built-in `node:sqlite` (WAL) | Zero native deps; portable schema maps cleanly to Postgres (see docs) |
| Auth | Signed HTTP-only cookie + Google OAuth (optional) | No session database required; demo path for local learning |
| Billing | Stripe Checkout (optional), demo upgrade fallback | Honest local behavior, production path documented |
| Analytics | PostHog (optional) | No key, no calls |

---

## Architecture in 20 seconds

```
Browser ── SSE /api/stream ◄──┬─ Next.js server (port 3102)
        ── REST /api/* ──────►│    ├─ lib/engine.js — 2s tick: advance runs, tool events,
                              │    │    health drift, completions, approvals, findings
                              │    ├─ lib/store.js + lib/db.js — agents, versions, runs,
                              │    │    events, lessons, audit, settings (SQLite/WAL)
                              │    ├─ lib/prompts.js — compiler, estimator, linter
                              │    ├─ lib/curriculum.js — 12 lessons (server-gated by plan)
                              │    └─ lib/auth.js / lib/billing.js / lib/report.js
                              └─ data/agentfleet.db (gitignored)
```

The engine starts lazily on the first request, hydrates active runs from the database, and broadcasts a snapshot to every SSE subscriber every 2 seconds. Commands (spin-up, run, kill, approve, settings) mutate engine state, write an audit row, persist, and broadcast.

Full detail: [technical_architect.md](technical_architect.md) · schema and code map in [overview.html](overview.html) (internal).

---

## Environment

Copy `.env.example` to `.env.local`. Everything is optional in local demo mode.

| Variable | Purpose |
|---|---|
| `AUTH_SECRET` | Signs session cookies. Required in real deployments. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Enables the real Google sign-in button. |
| `APP_URL` | Public origin used for OAuth redirects and checkout URLs. |
| `STRIPE_SECRET_KEY` / `STRIPE_PRICE_ID` | Real Fleet Pro Checkout. Without them, upgrades are simulated. |
| `STRIPE_WEBHOOK_SECRET` | Verifies `/api/billing/webhook` and flips the plan after a real checkout. |
| `NEXT_PUBLIC_POSTHOG_KEY` | PostHog product analytics. Without it, no calls. |
| `AF_DB_FILE` | Override the SQLite file path (mount a volume in production). |
| `AF_AUTO_LOGIN_EMAIL` | Dev-only screenshot convenience. Ignored in production. |
| `ALLOW_DEMO_LOGIN` | Set to `1` only for an intentionally public demo when Google OAuth is configured. Otherwise demo login is disabled in that case. |

Deploying to AlmaLinux + Podman: [production.md](production.md). Day-to-day setup, testing and troubleshooting: [instructions.md](instructions.md).

---

## Docs

| File | What it covers |
|---|---|
| [prd.md](prd.md) | Product requirements, users, scope, success metrics, monetization |
| [technical_architect.md](technical_architect.md) | Architecture, data flows, schema, API, engine, decisions |
| [design.md](design.md) | Design system: tokens, type, colour, components, motion, voice |
| [user_stories.md](user_stories.md) | Personas, journeys, epics, acceptance criteria, edge cases |
| [tests.md](tests.md) | Test strategy, case matrix, smoke suite, security/a11y checks |
| [features_backlogs.md](features_backlogs.md) | What shipped, what is partial, what comes next |
| [instructions.md](instructions.md) | Local setup, runbook, project map, troubleshooting |
| [production.md](production.md) | AlmaLinux 9 + Podman deployment, Caddy TLS, backups, upgrades |
| [security.md](security.md) | Threat model, OWASP Top 10 mapping, agent-specific risks |
| [marketing.md](marketing.md) | Audience, positioning, launch plan, content, pricing |
| [prompts.md](prompts.md) | Every prompt fragment, the compiler contract, how to change them |
| [overview.html](overview.html) | **Internal only** — full technical/data/business walkthrough. Not served by the app. |

---

## Project map

```
app/
  (app)/                 authenticated shell: deck, agents, runs, analytics,
                         academy, playground, library, approvals, budgets,
                         audit, settings
  login/                 sign-in (Google or demo)
  api/                   state, stream (SSE), agents CRUD/run/versions/duplicate,
                         runs, action, lessons, billing, audit, report, analytics, auth
components/
  providers/             fleet context: SSE, theme, toasts, tour, palette, modals
  shell/                 sidebar, topbar, palette, tour, toasts, upgrade
  ui/                    charts (radar, area, donut, heatmap…), primitives, controls
  agents/                Studio, RunModal
  academy/, ops/         lesson reader, budgets, audit, settings
lib/                     engine, store, db, prompts, curriculum, auth, billing,
                         audit chain, report, constants
data/                    SQLite database (gitignored)
public/screenshots/      product screenshots used in docs
scripts/smoke.mjs        one-command smoke suite
```

---

## Notes and known edges

- The simulation is intentionally transparent. Swap in provider adapters and the observability surfaces do not change.
- SQLite is the current persistence driver. The schema is portable; a Postgres adapter is a planned, documented seam (see `technical_architect.md` and `features_backlogs.md`). Do not run multiple app replicas against one SQLite file.
- Fonts are self-hosted; the app does not call a CDN at runtime.
- Google OAuth and Stripe Checkout paths are implemented but require your keys to exercise. The demo path is the supported local experience.
- No RBAC yet: the demo is a single workspace. Roles and scoping are in the backlog.

Built for people who read the logs.
