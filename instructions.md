# Instructions — Agent Fleet Console (install & run)

## 1. Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | **≥ 22.5** (26.x used in dev — has built-in `node:sqlite`) | `node -v` |
| npm | ≥ 10 | `npm -v` |
| curl (optional, for API smoke tests) | any | — |

No database server needed — SQLite ships inside Node.

## 2. Install

```bash
cd /Users/letmein/Desktop/100_apps/101_agents_visibility_dashboard/app_2_ox_alpha/core_app_nextjs
npm install
```

> Note: do NOT add `better-sqlite3` — on Node 26 its native build fails (AF-1002). The app uses Node's built-in SQLite.

## 3. Run (development)

```bash
npm run dev
# → http://localhost:3102
```

First load auto-creates `data/fleet.db`, seeds 8 agents + audit rows, and starts the simulation engine. You should see live numbers moving within ~2 seconds.

Useful demo actions:
- **Inject fault** (dashboard header) → watch health drop + heatmap cell light up.
- Lower **Settings → Guardrails → Approval threshold** to $0.01, then spin up a gpt-4o agent from the Factory → it lands in **Approvals**.
- **⌘K** palette for navigation/actions.

## 4. Run (production)

```bash
npm run build
npm start          # serves the production build on :3102
```

## 5. Reset data

```bash
npm run reset-db   # deletes data/fleet.db; reseeded on next request
```

## 6. Configuration

All optional; defaults in brackets:

| Env | Default | Purpose |
|---|---|---|
| PORT | 3102 | HTTP port (`next dev/start -p`) |
| FLEET_DB | ./data/fleet.db | SQLite file path |

Runtime knobs live in **Settings → Guardrails** (persisted to engine, not disk): session cap, approval threshold, max concurrency.

## 7. API smoke tests

```bash
BASE=http://localhost:3102
curl -s $BASE/api/state | head -c 300
curl -s -N --max-time 4 $BASE/api/stream            # hello frame + ticks
curl -s -X POST $BASE/api/agents -H 'Content-Type: application/json' \
     -d '{"name":"Demo","prompt":"tiny","model":"hy3-free","specNames":["Researcher"],"skillNames":[]}'
curl -s $BASE/api/report
curl -s $BASE/api/audit
```

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| Port busy | `lsof -ti tcp:3102 \| xargs kill -9` |
| `node:sqlite` not found | Node too old — upgrade |
| Charts empty first seconds | engine warming windows — normal for ≤60s |
| DB weirdness after manual edits | `npm run reset-db` |

Full error catalog: `errors.md`.
