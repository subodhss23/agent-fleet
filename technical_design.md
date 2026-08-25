# Technical Design — Agent Fleet Console (core_app_nextjs)

Decisions and rationale for the working implementation. Product/ADR-level "why" lives in `../technical_design_ox_alpha_free.md`.

## 1. Stack (and why)

| Choice | Why | Rejected alternative |
|---|---|---|
| Next.js 14 App Router, JS (no TS) | One deployable; route handlers give REST+SSE without a second server; matches sibling apps' toolchain | FastAPI sidecar — rejected: doubles ops for zero user-visible gain at this stage; seam preserved (`lib/engine.js` is framework-agnostic) |
| **`node:sqlite` (DatabaseSync)** | Zero native compilation. `better-sqlite3@9` fails to build against Node 26 headers on this machine (see errors.md AF-1002) — Node's built-in driver needs nothing | better-sqlite3 / Drizzle / Prisma — all add native or codegen deps we don't need for ≤8 tables |
| Custom CSS ported from prototype | Pixel-similar UI guaranteed; Tailwind would be a rewrite of proven styles | Tailwind |
| SSE (not WebSocket) | Server→client only; built-in reconnect; works over plain HTTP in Route Handlers | socket.io |
| In-process engine + globalThis singleton | Survives dev HMR; one writer to SQLite; no Redis/queue at this scale | BullMQ worker split — Phase B seam documented |
| React shell with string-built pages + event delegation | Guarantees UI parity with the approved prototype (same HTML/CSS), minimizes rewrite risk; input-heavy surfaces (Factory/Settings/Palette) are real controlled JSX | Full componentization of every chart — slower, no user-visible benefit yet |

## 2. Topology

```
Browser ── SSE /api/stream ◄──┐
        ── REST /api/* ──────►├─ Next.js server process (port 3102)
                              │    ├─ lib/engine.js  (singleton on globalThis)
                              │    │    ├─ tick() every 1.5s: stepAgent × N,
                              │    │    │   promote(), series push, findings scan (÷4),
                              │    │    │   persistAgent flush (÷8), broadcast()
                              │    │    └─ mutators: spinUp/control/approval/
                              │    │        findingAction/settings/inject/killAll
                              │    └─ lib/db.js → node:sqlite (WAL) data/fleet.db
                              └─ tables: agents · events · audit
```

Single process owns all writes (no busy-contention). Engine starts lazily on first API hit and keeps ticking for the life of the process.

## 3. Data flows

1. **Commands** — client `POST /api/action | /api/agents` → engine mutator → state change + `broadcast()` + audit row.
2. **Telemetry** — `tick()` computes deltas → `snapshot()` → SSE fan-out to every subscriber (hello frame = full snapshot; subsequent frames identical shape).
3. **Durability** — agent status/tokens flushed to SQLite every 8 ticks and on every terminal transition; completions insert `events`; governance actions insert `audit`. Crash recovery = rehydrate from `agents` table (in-flight sub-second telemetry loss accepted, documented).

## 4. Schema

```sql
agents(id PK, name, tags JSON, model, status, elapsed REAL, est REAL,
       tokens_in INT, tokens_out INT, speed REAL, health INT, proj TEXT,
       calls INT, errs JSON, last_error TEXT, requester TEXT,
       est_cost REAL, est_tok TEXT, created_at TEXT)
events(id AUTOINC, agent_id, ts, type, data JSON)
audit(id AUTOINC, ts, actor, action, target)
```

Series (cost/histIn/histOut/histSpeed/durations), findings, activity, decisions are **in-memory** by design (bounded windows; findings regenerate from live agents). Findings persistence = 📋 V1.1.

## 5. Estimation & approval gate

Server-side formula (mirrors client preview): tokens = (role+skills+core chars)/4 + 2000; cost = tokens·0.6·price.in + tokens·0.4·price.out. If cost > threshold (`settings.threshold`, default $0.35) → agent created `pending_approval`; Approve flips it to `queued` where the promoter picks it up when concurrency slot frees.

## 6. SSE contract

```
data: {"t":"hello","snap":{...}}      # on connect
data: {"t":"tick","snap":{...}}       # every 1.5s
: heartbeat                           # every 15s
snap = { now, agents[pubAgent], series{cost,histIn,histOut,histSpeed,durations},
         activity, alerts, findings, decisions, approvedToday, deniedToday, settings }
```
Reconnect strategy: EventSource auto-retry; client also refetches `/api/state` on mount.

## 7. Guardrails (server-enforced)

Budget cap (auto-pause promotions when fleetCost ≥ cap) · approval gate · concurrency clamp 1–20 · completion health rule (fail if <60 or 12% random). Injection endpoint exists purely as a demo fault-injector.

## 8. Hardening path (V1.1)

Auth.js session + workspace scoping column · zod validation layer · rate limiting · OTLP export · swap `node:sqlite`→Postgres behind `lib/db.js` interface.
