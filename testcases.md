# Test Cases — Agent Fleet Console (core_app_nextjs)

Prereq: app running (`npm run dev` or `npm start`) on :3102. `BASE=http://localhost:3102`.
Verified-by-script items were exercised during build (see git log); all should be re-run before release.

## API / Engine

| ID | Case | Steps | Expected |
|---|---|---|---|
| TC-A-01 | State snapshot | `curl $BASE/api/state` | 200; JSON has agents(8 seeded), series arrays ≤60 len, settings |
| TC-A-02 | SSE hello+ticks | `curl -N --max-time 5 $BASE/api/stream` | `t:"hello"` frame then `t:"tick"` frames ~1.5s apart; heartbeat comments after 15s |
| TC-A-03 | Spin-up cheap | POST /api/agents `{name:"T1",prompt:"tiny",model:"hy3-free",specNames:["Researcher"],skillNames:[]}` | 200 `{ok:true,gated:false}`; agent appears `queued`; promotes to `running` when slot frees |
| TC-A-04 | Approval gate | set threshold 0.01 via action.settings; POST expensive gpt-4o agent | 200 `gated:true`; status `pending_approval`; visible on /approvals |
| TC-A-05 | Approve flow | POST action approval {id,approve:true} | status → `queued`; decisions feed entry; badge count drops |
| TC-A-06 | Deny flow | same with approve:false | status → `cancelled`; decision logged |
| TC-A-07 | Kill preserves metrics | pick running id; control kill | status `cancelled`, tokens/cost retained in state + DB |
| TC-A-08 | Pause/resume | control pause then resume | statuses flip; elapsed freezes while paused |
| TC-A-09 | Illegal transition | kill an already-succeeded run | 409 AF-4009 |
| TC-A-10 | Missing name | POST /api/agents without name | 400 AF-3002 |
| TC-A-11 | Unknown action kind | POST kind:"nope" | 400 AF-4001 |
| TC-A-12 | Cross-id probe | control on id "zzz" | 404 AF-4044 |
| TC-A-13 | Settings commit | action settings {maxcon:7,cap:30,threshold:.5} | state.settings reflect; slider/cap inputs show values |
| TC-A-14 | Budget cap auto-pause | set cap below current spend; spin new agent | stays queued while over cap; alert fires |
| TC-A-15 | Completions | wait for est. elapse (or shorten est via DB) | terminal `success`/`failed`; durations array grows; audit row `run.*` |
| TC-A-16 | Ledger reconciliation | sample run: Σ(events) tokens == agents.tokens_* | equality (nightly job parity in prod plan) |

## UI (Playwright/chrome manual)

| ID | Case | Expected |
|---|---|---|
| TC-U-01 | Load dashboard | KPI bar + 8-row table populated; SSE pill LIVE; numbers change within ~3s |
| TC-U-02 | Nav all pages | each sidebar item opens its section with data (no blanks) |
| TC-U-03 | Factory compose | toggle chips → preview + estimate update; conflicts appear for security-auditor + web-scraper |
| TC-U-04 | Gated spin-up | lower threshold in Settings, spin costly agent → redirected to Approvals with card |
| TC-U-05 | Compare | select two runs → compare bar → grid + diff render below table |
| TC-U-06 | Drawer | row click opens stats/waterfall/log; Kill works w/ confirm-free direct button |
| TC-U-07 | Copilot remediate | Fix on a finding removes it and mutates the target agent (kill/restart/raise) |
| TC-U-08 | Heatmap/funnel/ctx/histogram | all four panels repaint each tick without NaNs |
| TC-U-09 | CSV exports | runs + invoice downloads parse in Numbers/Excel |
| TC-U-10 | Board report | modal opens with md; copy + download work |
| TC-U-11 | Reconnect | kill network 10s → pill RECONNECTING, data resumes gap-free-ish |
| TC-U-12 | Palette | ⌘K opens; filter narrows; Enter executes |

## Security probes (post-auth V1.1)

SEC-01 tenancy sweep · SEC-05 role matrix · SEC-06 BYOK encryption · SEC-07 scrubber · SEC-09 webhook sig — see root `security.md`; not yet applicable to single-tenant demo except SEC-11 audit-chain visual.

## Load notes

Single node validated informally: 6 concurrent simulated agents + 1 SSE client at <5% CPU. Formal k6 gates deferred until multi-user.
