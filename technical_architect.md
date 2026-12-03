# Technical Architecture — Agent Fleet v2.0

This document is the engineering map: how the app is assembled, where state lives, how a run moves through the system, and which tradeoffs were made. Product intent lives in [prd.md](prd.md); the visual system in [design.md](design.md); the internal all-in-one walkthrough in [overview.html](overview.html).

---

## 1. System at a glance

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Browser (React 18 client components)                                        │
│  FleetProvider ── SSE ──────────────────────────────────────────────┐       │
│  pages/routes ── fetch REST ───────────────────────────────────┐    │       │
│  ⌘K palette · tour · toasts · theme (localStorage)              │    │       │
└────────────────────────────────────────────────────────────────┼────┼───────┘
                                                                 ▼    ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ Next.js 14 server process (node runtime, port 3102)                         │
│                                                                              │
│  Route handlers (/api/*)          Server components / layouts               │
│   auth · state · stream (SSE)      auth gate, plan gate, lesson data,        │
│   agents CRUD/run/versions         initial snapshot, agent/version fetch     │
│   runs · action · lessons                                                  │
│   billing · audit · report · analytics                                     │
│         │                                  │                                │
│         ▼                                  ▼                                │
│  lib/engine.js  (singleton on globalThis, 2s tick)                          │
│    advance runs · emit tool events · health drift · finish · promote        │
│    approvals · ambient traffic · findings · series · broadcast              │
│         │                                                                   │
│         ├── lib/prompts.js  (pure: compiler, estimator, linter, normalizer)  │
│         ├── lib/curriculum.js / constants.js (static content + catalogs)    │
│         ├── lib/audit.js     (SHA-256 chain)                                │
│         └── lib/store.js → lib/db.js → SQLite (WAL) at data/agentfleet.db    │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Design centre:** one process, one writer, one clock. The engine is the only thing that mutates live run state; route handlers call engine methods for command-like operations and `store` for CRUD. Snapshots are the read model.

---

## 2. Runtime topology

- **Next.js App Router** with a route group `app/(app)` for authenticated pages and a shared server layout that:
  1. resolves the session user (redirect to `/login` if absent),
  2. starts the engine lazily via `getEngine()` and takes a snapshot for first paint,
  3. loads lesson progress,
  4. wraps the client shell in `FleetProvider`.
- **Node runtime** for all API routes that touch SQLite or crypto. No edge runtime.
- **SSE** rather than WebSocket: telemetry is server→client only, reconnect is built into `EventSource`, and it passes through ordinary HTTP proxies (with `X-Accel-Buffering: no`).
- **No external services required.** Fonts are self-hosted via `@fontsource-variable`; Google, Stripe and PostHog are optional integrations.

### First request sequence

1. `GET /deck` → server layout → `getSessionUser()` (cookie) → no user → redirect `/login`.
2. `/login` renders; user clicks demo → `POST /api/auth/demo` → sets `af_session` signed cookie → client pushes `/deck`.
3. Layout calls `getEngine()`. Engine builds state from `store.listActiveRuns()` + `store.listRuns(80)` + settings, seeds chart series and the decision feed from the audit chain, and starts the 2s interval.
4. Layout renders the shell with `initialSnapshot` and progress; client connects to `/api/stream` and receives a fresh snapshot (hello is the first frame).
5. Every 2s the engine broadcasts; the provider replaces `snapshot`, and subscribed pages re-render.

---

## 3. State model

### Persistent (SQLite)

| Table | Purpose | Key columns |
|---|---|---|
| `users` | Session identity and plan | `id`, `email UNIQUE`, `name`, `avatar`, `plan` (`free`/`pro`), `created_at` |
| `agents` | Current agent config | `id`, `name`, `slug`, `description`, `model`, `core_prompt`, `specialists` JSON, `skills` JSON, `tools` JSON, `guardrails` JSON, `project`, `tags` JSON, `color`, `status` (`active`/`archived`), `version`, `created_by`, `created_at`, `updated_at` |
| `agent_versions` | Immutable prompt + config history | `id`, `agent_id`, `version`, `core_prompt`, `config` JSON, `note`, `created_by`, `created_at` |
| `runs` | One row per execution (live, historical, tunnel) | `id`, `agent_id`, `agent_name`, `mode` (`live`/`playground`), `model`, `status`, `trigger`, `task`, `prompt_snapshot`, `started_at`, `ended_at`, `elapsed`, `est`, `tokens_in`, `tokens_out`, `cost`, `health`, `tool_calls`, `tool_errors` JSON, `last_error`, `project`, `version`, `result` |
| `run_events` | Flight-recorder entries | `id`, `run_id`, `ts`, `type`, `label`, `detail`, `duration_ms`, `severity` |
| `lesson_progress` | Academy progress per user | `id`, `user_id`, `lesson_slug`, `status`, `score`, `minutes`, `updated_at`, UNIQUE(user_id, slug) |
| `audit` | Tamper-evident trail | `id`, `ts`, `actor`, `action`, `target`, `meta` JSON, `hash`, `prev_hash` |
| `settings` | Workspace key/value | `key`, `value` JSON |
| `schedules` | Recurring run definitions (UI only in this release) | `id`, `name`, `agent_id`, `cadence`, `next_run`, `last_status`, `paused` |

JSON columns are text in SQLite and map to `jsonb` in Postgres. Timestamps are ISO-8601 UTC strings.

### In-memory (engine)

- `runs: Map<id, LiveRun>` — active runs only: running, queued, paused, pending approval. Includes speed, context %, next-event counter.
- `recent: Run[]` — last 80 completed runs (for fast dashboards and per-agent stats without re-querying everything).
- `series` — bounded arrays (≤60 points) of spend, throughput, tokens and durations.
- `activity`, `alerts`, `findings`, `decisions` — bounded UI feeds.
- `settings` — copy of persistent settings refreshed on update.
- `subscribers` — SSE writer callbacks.

The engine hydrates active runs on process start. Losing sub-second telemetry on a crash is accepted; run status/tokens/cost/health are persisted **every tick**, and events at each meaningful transition.

---

## 4. Engine lifecycle

```
every 2s:
  1. for each running run:
       elapsed += 2
       speed = model.tps × jitter
       tokens_out += speed×2; tokens_in += (speed×0.55+12)×2
       cost = tokens_in/1e6×price_in + tokens_out/1e6×price_out
       context% = tokens_in / model.ctx
       when nextEventIn hits 0:
          pick a tool from the agent's toolbox
          roll the failure probability for that tool
          write a run_event (ok or error), adjust health
          schedule next event in 2–5 ticks
       persist run row
       if elapsed >= est: finish
  2. promote queued runs while running < concurrency AND daily spend < cap
  3. maybe launch ambient traffic (if enabled, <2 active, 45s cooldown)
  4. every 4th tick: scan findings, expire resolved ones
  5. append series, strip to window
  6. broadcast snapshot
```

**Completion:** success if health ≥ 60 and a 6% random failure roll does not fire; else failed. A generated deliverable (`result`) is written based on the specialist type. Finish writes a `run_events` row, audit `run.finish`, updates series, and moves the run to `recent`.

**Approval gate:** `createRun()` computes the estimate via `lib/prompts.estimateRun()`; if the estimated cost exceeds `settings.approvalThreshold`, the row is inserted as `pending_approval` with zero tokens and the cost set to the estimate. The scheduler never touches it. Approve flips it to `queued`; deny writes `cancelled`.

**Spend cap:** promotion checks today's persisted spend (`getTodayStats()`); if at/over `settings.spendCap`, it stops promoting and raises an alert once. Running work is not killed automatically — an operator decision, and it is logged.

**Ambient traffic:** demo affordance. Creates occasional runs from a random agent with a task appropriate to its specialist. Toggle in Settings; off means a quiet fleet.

**Findings:** run-level heuristics — projected budget overshoot, tool-error clusters, health decay, context above 80% — with a suggested fix (`kill`, `restart`, `inspect`). The fix executes the same guardrailed engine methods as a human action and writes to audit.

**Why a simulation:** the product's value is the control surface, not the model call. A deterministic-enough local engine makes the app runnable offline, keeps demos free, and keeps the learning loop safe. The seam is explicit: replace `emitToolEvent` + completion/result generation with provider adapters; the recorder, budgets, approvals, versions and audit do not change.

---

## 5. Prompt compiler (`lib/prompts.js`)

Pure functions used by both client (Studio preview) and server (write path + estimates), so the preview is byte-for-byte the prompt the engine stores.

**Order (stable first → volatile last, for attention and prompt caching):**

1. **Identity** — name, description, project, runtime model/context.
2. **Mission** — the core instructions or an explicit "no mission yet" warning.
3. **Specialist directives** — one to three role prompts from the catalog.
4. **Loaded skills** — each skill's prompt fragment.
5. **Toolbox** — every enabled tool with its policy, or an explicit no-tools rule.
6. **Guardrails** — budget with an 80% stop rule, output ceiling, wall clock, human-in-loop, filesystem write policy, network allowlist, rule zero (guardrails win).
7. **Output contract** — one of five format specs (summary, report, JSON, patch, conversational).
8. **Escalation** — stop looping; write state and the smallest human decision.

`normalizeAgent()` clamps and whitelists every field (name length, model ID, catalog IDs, numeric guardrails, output format) and preserves persistence metadata (`id`, `version`, timestamps) when present. `estimateRun()` projects input tokens (prompt + task + overhead), output tokens (55% of the ceiling), cost from published prices, context percentage and an estimated wall-clock duration. `detectIssues()` implements the pre-flight lint; levels are `danger`, `warn` and `info`.

The exact prompt fragments are documented in [prompts.md](prompts.md), which is generated from the same catalogs in `lib/constants.js`.

---

## 6. API surface

All handlers are `force-dynamic`, node runtime. Mutations require a valid session; pages are additionally gated by the server layout.

| Method & path | Auth | Purpose |
|---|---|---|
| `GET /api/state` | yes | Full engine snapshot (fallback + initial refresh) |
| `GET /api/stream` | yes | SSE: first snapshot, then each broadcast, heartbeat `: heartbeat` every 15s |
| `GET /api/agents` | yes | List agents, including archived |
| `POST /api/agents` | yes | Create + version 1 + audit |
| `GET /api/agents/[id]` | yes | Agent + versions |
| `PATCH /api/agents/[id]` | yes | Update → new version (+audit) or archive/restore when `status` is the only field |
| `DELETE /api/agents/[id]` | yes | Archive (soft delete; runs preserved) |
| `POST /api/agents/[id]/duplicate` | yes | Clone as a new agent |
| `GET/POST /api/agents/[id]/versions` | yes | List versions; restore a version (writes a new one) |
| `POST /api/agents/[id]/run` | yes | Create a run (live or `mode: "playground"`), estimate, gate |
| `GET /api/runs` | yes | Filterable run list (`limit`, `status`, `mode`, `agentId`) |
| `GET /api/runs/[id]` | yes | Live or stored run + events + agent summary |
| `POST /api/action` | yes | `kill`, `pause`, `resume`, `rerun`, `approve`, `deny`, `finding-fix`, `finding-dismiss`, `inject`, `killall`, `settings`, `schedule-toggle`, `verify-chain` |
| `GET/POST /api/lessons/progress` | yes | Read progress; complete a lesson (403 `AF-4030` when locked) |
| `POST /api/billing/upgrade` | yes | Stripe Checkout URL when configured, demo upgrade otherwise |
| `GET /api/audit` | yes | Audit rows + chain status |
| `GET /api/audit/verify` | yes | Recomputed chain verification |
| `GET /api/report` | yes | Board report markdown |
| `GET /api/analytics` | yes | Aggregates + project budgets + agents |
| `GET /api/health` | no | Liveness probe for the container/load balancer |
| `POST /api/auth/demo` | no | Demo session (sets signed cookie) |
| `GET /api/auth/google/start` / `callback` | no | OAuth 2.0 authorization-code flow |
| `POST /api/auth/logout` | yes | Clear session |

**Response conventions:** `{ ok: true, ...data }` or `{ ok: false, error: "AF-xxxx", message }`. Error codes are stable and referenced in tests. The client surfaces `message` in a toast and keeps `error` as a small code.

**SSE contract**

```
data: {"t":"snap","now":...,"agents":[...],"runs":[...],"kpis":{...},
       "series":{...},"activity":[...],"alerts":[...],"findings":[...],
       "decisions":[...],"settings":{...},"live":true}

: heartbeat
```

The snapshot intentionally omits `corePrompt`, `promptSnapshot` and `result` to keep the 2s frame small; those are fetched on demand from `/api/agents/[id]` and `/api/runs/[id]`.

---

## 7. Authentication & authorization

- **Session:** HMAC-SHA256 over `{userId, exp}`, stored in an HTTP-only, `SameSite=Lax`, `Secure` (production) cookie named `af_session`, 14-day expiry. `AUTH_SECRET` signs it; a dev fallback exists, and production should set a real secret.
- **Google OAuth:** `/api/auth/google/start` creates a random state, stores it in a short-lived HTTP-only cookie, redirects to Google; the callback verifies state, exchanges the code, fetches the profile, upserts a user by email, and sets the session. `APP_URL` controls the redirect URI.
- **Demo login:** one-click session for `demo@agentfleet.dev` when OAuth is not configured. `AF_AUTO_LOGIN_EMAIL` is a local convenience and is **ignored in production**.
- **Authorization:** single-workspace demo — any signed-in user can operate the fleet. Plan gating is server-side for lessons: locked lessons return `403 AF-4030`, and progress for them cannot be written. Pro is stored on `users.plan`.
- **CSRF surface:** state-changing requests are JSON `POST/PATCH` with a `SameSite=Lax` cookie (cross-site forms/fetches do not carry it), and the app exposes no CORS. A same-origin assertion and token would be the next hardening step (see [security.md](security.md)).

---

## 8. Persistence and the Postgres seam

The production image runs Node 24; the app requires Node ≥ 22.5. This release ships **SQLite via `node:sqlite`** (DatabaseSync, WAL, synchronous API). Rationale: zero native compilation, one file, trivial local start, enough for a single-process demo/production-single-node.

- DB path: `AF_DB_FILE` or `data/agentfleet.db` (gitignored).
- WAL + `synchronous=NORMAL` trades a tiny crash window for throughput; acceptable for telemetry.
- All access goes through `lib/store.js`; only it and `lib/db.js` know SQL.
- Schema is deliberately portable: TEXT/INTEGER, ISO timestamps, JSON text.

**Postgres plan (V2.1, not wired in this release):**
1. Create a dedicated database and role (see [production.md](production.md)).
2. Apply `scripts/schema.postgres.sql` (provided) — JSON → `jsonb`, timestamps → `timestamptz`, `id INTEGER PRIMARY KEY AUTOINCREMENT` → `GENERATED ALWAYS AS IDENTITY`.
3. Add `lib/store.pg.js` implementing the same exported function signatures with `pg`; use a short-lived pool.
4. Convert store/engine call sites to `await` (the engine tick becomes async; guard against overlapping ticks). Cache snapshot reads; keep one broadcaster.
5. Use an advisory lock or a single worker for promotion so multiple replicas cannot double-start runs.
6. Add a migration runner and a one-off copy script for existing demo data.

Until then: **run exactly one app process against one SQLite file.** Podman deployment mounts a single volume; a `restart: always` single replica is the supported topology. Multi-replica requires Postgres.

---

## 9. Frontend architecture

- **Server components** handle auth, plan gating, initial data for pages that need DB access, and metadata.
- **Client components** own interaction: the fleet provider (SSE, theme, toasts, modals), Studio, runs drawer, lesson quiz, playground, settings.
- **Context** (`FleetProvider`) exposes snapshot-derived data (`agents`, `runs`, `kpis`, `series`, `settings`), user/plan/progress, UI state (palette, tour, upgrade, run modal) and actions (`markLesson`, `upgrade`, `openPro`, `openRun`).
- **Data fetching:** initial snapshot via the server layout; live updates via SSE; detail fetches (`agent`, `run`) on demand; server pages pass read-only data as props for analytics, audit, budgets, lesson content.
- **Charts** are hand-built SVG components (radar, area, multi-line, donut, histogram, heatmap, sparkline). No chart library — keeps bundle small and the visual language consistent.
- **Styling** is one hand-written design system in `app/globals.css` using CSS custom properties for both themes. No Tailwind, no CSS-in-JS runtime.
- **Theme** is applied by an inline script reading `localStorage` before paint; toggling updates `data-theme` and persists.
- **Accessibility:** labelled inputs, `aria-checked` on switches, dialog semantics, keyboard palette with arrow/enter, Escape closes modals/drawers, focus-visible rings, reduced-motion query.

---

## 10. Key decisions and tradeoffs

| Decision | Why | Cost / alternative |
|---|---|---|
| In-process engine + SSE | Zero infrastructure; live feel with one writer; trivial local start | Single process; cannot horizontally scale (until Postgres + worker) |
| SQLite via `node:sqlite` | No native builds, no external DB, instant demo | Single writer, no replicas; Postgres adapter planned |
| Simulated provider execution | Safe, offline, free; learning is the point | Not a real model connection; explicitly labelled; adapters planned |
| Prompt compiler shared by client/server | Preview cannot drift from reality; estimates and lint use the same rules | Slightly larger client bundle; pure module, no secrets |
| Versions as full snapshots | Simple, debuggable, restoring is trivial | Duplicate storage; fine at prompt sizes |
| Hash-chained audit in SQLite | Tamper-evident without external infrastructure | Chain verification is O(n); fine at demo scale |
| React string-free UI (unlike v1 prototype) | Accessibility, state correctness, maintainability | More components, but far fewer event-delegation bugs |
| Single-workspace, single-role | Ship the loop before RBAC | Documented gap; Team tier requires scoping |
| Theme with CSS variables | One component tree, no duplicated styles | Design discipline required for both palettes |

---

## 11. Failure modes and recovery

| Failure | Behavior | Recovery |
|---|---|---|
| Server restarts mid-run | Active runs rehydrated from `runs`; sub-second telemetry lost; elapsed/tokens/cost current to last tick | Engine continues the run; no manual action |
| SSE disconnect | `EventSource` retries; provider marks `SYNC`; snapshot fallback via `/api/state` on mount | Automatic |
| SQLite write failure | Persist logs the error, engine keeps the in-memory run | Check disk/permissions; reset demo DB if corrupted |
| Bad agent config | Normalizer clamps values; lint warns; run estimate rejects empty task | Edit in Studio |
| Approval forgotten | Pending runs sit visibly in Approvals with a sidebar badge | Approve/deny; audit records it |
| Spend cap hit | Promotions stop; alert raised; running runs continue | Raise cap in Settings or kill runs |
| OAuth misconfigured | Login shows a precise error and the demo path | Set env vars and `APP_URL` |
| Stripe misconfigured | Upgrade returns an error toast; no plan change | Check keys/price; demo mode still works |
| Context runaway | Context pressure meter + finding at >80%; agent flagged | Kill/restart, compact the prompt |
| Prompt injection in tool output | Simulated only, but policy says treat tool text as data; red-team toggle demonstrates | Add tool policies, tighten allowlists; real adapters must separate channels |

---

## 12. Performance notes

- Snapshot generation is O(agents + active runs + bounded series) and runs every 2s; the frame excludes large prompt/result fields.
- SQLite writes are synchronous; at demo scale (≤8 concurrent runs) this is well under the 2s tick. If concurrency grows, batch persists and use Postgres.
- SSE fan-out writes the same JSON string to each subscriber; no per-client serialization.
- Client updates replace one context object; pages subscribe to derived arrays. At 2s cadence this is cheap, but avoid expensive render-time computation — the Studio compiler and lint are memoized.
- Charts use SVG paths with fixed viewBoxes; animations are CSS transforms/opacity and respect reduced motion.

---

## 13. Code map

```
lib/constants.js        models, tools, skills, specialists, templates, plans, defaults
lib/prompts.js          normalizeAgent, composeAgent, estimateRun, detectIssues, slugify
lib/curriculum.js       modules, 12 lessons, gating helpers, progress helpers
lib/db.js               SQLite connection, schema, deterministic seed data
lib/store.js            agents/versions/runs/events/progress/audit/settings/users/schedules/analytics
lib/engine.js           live simulation, SSE snapshots, commands, approvals, findings
lib/audit.js            SHA-256 chain append + verify
lib/auth.js             signed session, Google OAuth helpers, demo login
lib/billing.js          Stripe Checkout (optional) / demo upgrade
lib/report.js           board report + project budgets
lib/analytics.js        PostHog client capture/identify (no-op without key)
lib/format.js           money/compact/mmss/duration/time helpers
lib/http.js             API auth/response helpers
app/(app)/*             authenticated page routes + shell layout
app/api/*               route handlers (see §6)
components/*            shell, providers, UI, charts, feature components
scripts/smoke.mjs       end-to-end API/page smoke test
```

---

## 14. What future engineers should know first

1. The **server write path is the source of truth**: `createAgent`/`updateAgent` normalize, version and audit. Do not write SQL from routes.
2. **Every save is a version.** If you change prompt/config persistence, preserve the version contract — the UI and audit depend on it.
3. **The engine is a singleton.** Any new command must go through the engine API so subscribers and persistence stay consistent.
4. **Plan gating is server-side**; do not rely on hiding UI.
5. **The simulation is labelled.** If you add real providers, keep the honesty and the recorder contract; do not silently swap in live calls.
6. **Reading the app:** start at `app/(app)/layout.jsx` → `FleetProvider` → a page; then `lib/engine.js`; then `lib/store.js`; then `lib/prompts.js`.
