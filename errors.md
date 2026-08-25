# Errors — Agent Fleet Console (core_app_nextjs)

Wire format: `{ ok:false, error:"AF-XXXX", message }` with proper HTTP status. Server console carries full stacks; client surfaces toasts.

## Code registry

### 1xxx Environment / bootstrap
| Code | Meaning | Fix |
|---|---|---|
| AF-1001 | Node < 22.5 (no `node:sqlite`) | Upgrade Node (26 used in dev) |
| AF-1002 | `better-sqlite3` build failure if you swap drivers | Use bundled `node:sqlite` (default); or set Node LTS + rebuild |
| AF-1003 | Port 3102 busy | `lsof -ti tcp:3102 \| xargs kill -9` or change `-p` |
| AF-1004 | DB locked (EBUSY) | Single-process guarantee broken — don't run two servers on same `data/fleet.db` |

### 3xxx Composition
| Code | HTTP | Message |
|---|---|---|
| AF-3001 | 400 | Pick capabilities or write a core prompt |
| AF-3002 | 400 | Agent name is required |
| AF-3004 | 400 | Core prompt exceeds 24k char cap |

### 4xxx Client / API misuse
| Code | HTTP | Message |
|---|---|---|
| AF-4001 | 400 | Unknown action kind |
| AF-4009 | 409 | Action not allowed in current status (e.g., pause a succeeded run) |
| AF-4044 | 404 | Run / finding / pending approval not found (also covers cross-workspace probes post-auth) |

### 5xxx Provider / runtime
| Code | HTTP | Meaning |
|---|---|---|
| AF-5000 | 500 | Unhandled server error (stack in server log, `requestId` future) |
| AF-5001–5004 | reserved | provider auth / rate-limit / timeout / malformed (Mock scenarios trigger these classes on tool calls) |
| AF-DEMO | – | Injected fault marker (demo only) |

## Known behaviors (by design)

- **Kill preserves partial metrics** — run becomes `cancelled`, tokens/cost stay visible.
- **Completions can fail** — health <60% at finish ⇒ `failed`; ~12% random flake adds realism.
- **Approvals gate** — spin-ups above threshold return `gated:true`; they sit in `pending_approval` and burn nothing until approved.
- **Series are in-memory** — after a restart, charts restart their 60-tick windows; agents/history persist.

## Environment-specific gotchas (encountered during build)

| Symptom | Cause | Fix |
|---|---|---|
| `SQL logic error: 20 values for 19 columns` on spin-up | placeholder/arg mismatch in INSERT (shipped bug, fixed v0.8.0) | keep columns/values in sync; test INSERTs standalone |
| `NOT NULL constraint failed: agents.health` in tick loop | in-memory agent missing field persisted unguarded | `persistAgent` now clamps defaults + try/catch logs `PERSIST_FAIL` |
| Empty POST bodies with HTTP 500 but stale stack traces | old `next start` process still holding :3102 serving previous build | `lsof -ti tcp:3102 | xargs kill -9` before restarting |
| `node:sqlite` not found | Node < 22.5 | upgrade Node |

## Alerting hooks (parity with spec)

Server pushes alert feed entries on: guardrail soft-warn (80% cap), run failure, injected fault, copilot critical finding, budget-cap auto-pause. Client renders them on Insights; webhooks = 📋 V1.1.
