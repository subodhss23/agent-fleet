# Features & Backlog — Agent Fleet v2.0

Status legend: **Shipped** (working and covered) · **Partial** (works with a documented limitation) · **Planned** · **Idea**.

---

## 1. Shipped in v2.0

### Learn
| # | Feature | Status | Notes |
|---|---|---|---|
| L-01 | Flight School: 4 modules, 12 lessons | Shipped | Foundations / Build / Run / Scale |
| L-02 | Lesson reader with objective, sections, lists, code, callouts | Shipped | Structured content, not markdown blobs |
| L-03 | Hands-on drills linking into Studio, Library, Analytics, Runs | Shipped | Each lesson has a drill and CTA |
| L-04 | Two-question checkpoints with explanations and scoring | Shipped | Score logged per user |
| L-05 | Progress tracking, ring, minutes, statuses | Shipped | `lesson_progress` per user |
| L-06 | 3 free lessons + Fleet Pro gate (UI + API) | Shipped | `AF-4030` server refusal |
| L-07 | Locked lesson preview with blurred content and upgrade CTA | Shipped | Paywall at the moment of intent |

### Build
| # | Feature | Status | Notes |
|---|---|---|---|
| B-01 | Hangar grid with search, project/status filters, sort | Shipped | Active / archived / all |
| B-02 | Create agent (blank or template) | Shipped | v1 + audit + list refresh |
| B-03 | Edit agent: identity, model, role, skills, tools, guardrails | Shipped | Full CRUD with normalization |
| B-04 | 5 models with real per-1M pricing/context | Shipped | GPT-4o, Claude Sonnet 4, Gemini 2.0 Flash, DeepSeek V3, Llama 3.3 70B |
| B-05 | 12 specialist role directives | Shipped | One primary recommended, up to 3 |
| B-06 | 16 skill prompt fragments with categories/search | Shipped | Installable from Library |
| B-07 | 8 tools with risk labels and per-tool policies | Shipped | Read/write/bash/network/browser/sql/memory/PR |
| B-08 | Guardrails: budget, output ceiling, approval threshold, wall clock, human-in-loop, writes, allowlist, output contract | Shipped | Normalized and rendered into the prompt |
| B-09 | Live compiled prompt preview with section colours | Shipped | Same pure compiler as server |
| B-10 | Token count, projected cost, context pressure | Shipped | Model-aware |
| B-11 | Pre-flight lint (contradictions, skills without tools, prompt soup, context hog, etc.) | Shipped | danger/warn/info |
| B-12 | Version history with notes, diff and restore | Shipped | Restore writes a new version |
| B-13 | Duplicate and archive/restore | Shipped | Soft delete preserves runs |
| B-14 | Save/validation error handling and toasts | Shipped | Stable error codes |
| B-15 | Template strip in new-agent Studio | Shipped | 6 templates |

### Run
| # | Feature | Status | Notes |
|---|---|---|---|
| R-01 | Start run with task, estimate and gate warning | Shipped | Run modal from Studio/Hangar |
| R-02 | Approval gate on estimated spend | Shipped | Pre-flight, queue-based |
| R-03 | Live flight deck KPIs and radar | Shipped | SSE every 2s |
| R-04 | Now-flying list with progress, speed, cost | Shipped | Queued/paused/pending included |
| R-05 | Spend, throughput, context and error telemetry | Shipped | Bounded series |
| R-06 | Copilot findings with fix/dismiss | Shipped | Budget/tool/health/context heuristics |
| R-07 | Mission feed and alerts | Shipped | Live activity |
| R-08 | Black box table with filters/search | Shipped | Live/green/red/tunnel |
| R-09 | Run drawer with flight recorder | Shipped | Tool calls, durations, errors, finish |
| R-10 | Prompt snapshot per run | Shipped | Immutable evidence |
| R-11 | Deliverable result per run | Shipped | Specialist-specific generated output |
| R-12 | Kill / pause / resume / rerun | Shipped | Audited |
| R-13 | Two-run comparison with prompt diff | Shipped | Metrics + diff |
| R-14 | CSV export of runs | Shipped | Filtered set |
| R-15 | Wind tunnel with immediate sandbox start | Shipped | Bypasses queue |
| R-16 | Red-team prompt-injection toggle | Shipped | Appends hostile payload |
| R-17 | Console streaming of events + result | Shipped | 2s polling of run detail |
| R-18 | Tunnel history | Shipped | Filtered black box |
| R-19 | Ambient traffic (demo), concurrency, spend cap | Shipped | Settings-controlled |

### Govern
| # | Feature | Status | Notes |
|---|---|---|---|
| G-01 | Approvals queue with approve/deny | Shipped | Decisions feed |
| G-02 | Project budgets and spend-vs-budget bars | Shipped | 5 projects seeded |
| G-03 | Forecast from 7-day run rate | Shipped | Labelled honestly |
| G-04 | Invoice table + CSV | Shipped | Project, tokens, success/fail |
| G-05 | Board report markdown | Shipped | Copy/download |
| G-06 | Hash-chained audit log | Shipped | SHA-256, append-only |
| G-07 | Chain verification UI/API | Shipped | Recomputes from genesis |
| G-08 | Compliance self-assessment mapping | Shipped | SOC2/GDPR/ISO/CCPA/HIPAA |
| G-09 | Retention, residency, PII scrub controls | Shipped | Persisted + reflected in audit page |
| G-10 | Settings: guardrails, data, integrations, providers, plan | Shipped | Audit on change |
| G-11 | Workspace JSON export | Shipped | User/settings/integration status |
| G-12 | Audit JSON export | Shipped | Rows + chain |

### Platform
| # | Feature | Status | Notes |
|---|---|---|---|
| P-01 | Google OAuth (env-gated) | Partial | Implemented, untested without real keys |
| P-02 | One-click demo session + signed cookies | Shipped | HTTP-only, SameSite=Lax; refused in production once OAuth is set unless `ALLOW_DEMO_LOGIN=1` |
| P-03 | Per-user plan, server-side lesson gating | Shipped | Free/Pro |
| P-04 | Stripe Checkout + signed webhook (env-gated) | Partial | Demo fallback tested; real checkout/webhook requires keys |
| P-05 | PostHog (env-gated) | Partial | Snippet + events; no key = no calls |
| P-06 | SSE with heartbeat + reconnect | Shipped | EventSource |
| P-07 | Snapshot API | Shipped | Fallback |
| P-08 | First-run tour + replay | Shipped | localStorage |
| P-09 | Command palette ⌘K | Shipped | Nav, agents, lessons, actions |
| P-10 | Night/paper themes, no flash | Shipped | CSS vars + inline script |
| P-11 | Responsive (390+) | Shipped | Sidebar drawer, stacked grids |
| P-12 | Reduced motion, focus, aria | Shipped | Manual audit |
| P-13 | SQLite persistence + seeding | Shipped | WAL, deterministic-ish |
| P-14 | One-command smoke test | Shipped | `npm run smoke` |
| P-15 | Docs set + internal overview | Shipped | See README index |

---

## 2. Partial — what the limitation actually is

| Feature | Limitation | Next step |
|---|---|---|
| Execution engine | Simulates model/tool calls; no provider keys | Provider adapters behind `lib/engine.js`; keep the recorder contract |
| Google OAuth | Code path exists; needs real client ID/secret + `APP_URL` | Test with a Google project; add redirect URI docs to production runbook |
| Stripe billing | Checkout + signature-verified webhook exist; needs live keys and endpoint configuration to exercise | Test with Stripe CLI against a staging endpoint |
| PostHog | Client snippet only; no server events | Add server-side capture for runs/completions where useful |
| Schedules | UI data model and toggle exist; no cron worker | Worker + queue (or Postgres advisory lock) to enqueue scheduled runs |
| Retention | Policy stored and displayed; no purge job | Scheduled janitor per workspace, audited |
| Residency | Setting stored and surfaced; no actual region routing | Deploy regional instances / route at the edge |
| Multi-tenancy | Single workspace, one role | Workspace scoping columns + RBAC + invites |
| Schedules table | Seeded rows, pause/resume API | Wire to engine and run history |
| Marketplace | Library installs only | Publishing, ratings, payouts |

---

## 3. Backlog

### P0 — before calling it production-ready
1. **Postgres store adapter.** Implement `lib/store.pg.js`, convert call sites to async, add migrations. Needed for replicas and real retention at scale. Schema already in `scripts/schema.postgres.sql`.
2. **Stripe end-to-end reconciliation.** Webhook and signature verification are implemented; exercise with Stripe CLI and reconcile refunds/disputes/cancellations.
3. **Rate limiting + same-origin assertion** on mutation APIs (`/api/action`, agent writes, auth). Protect against scripted abuse and tighten CSRF.
4. **Real provider adapter architecture.** `EngineAdapter` interface: start run, poll/stream tokens, tool events, finish; keep simulated adapter as default and label it. Keys are BYOK and never stored in the DB.
5. **Scheduled runs execution.** Worker or in-engine cron for the existing `schedules` table; audit each trigger; show last run.
6. **Retention janitor.** Delete runs/events past policy; keep audit longer; run daily; log counts.
7. **Backups for SQLite volume** (or Postgres) with restore drill documented and tested.

### P1 — the next product layer
8. **Evals.** Golden-set cases per agent, pass rules, run on version save, attach score to versions/runs. The curriculum already teaches this; the product should do it.
9. **Canary version routing.** Send a share of live runs to vN+1 and compare success/cost per success against the champion.
10. **RBAC + invites.** Owner / Admin / Member / Viewer; approve and settings permissions; workspace scoping.
11. **Multi-workspace.** Projects as isolation boundaries for agents, budgets and audit.
12. **Better search/filtering** in runs (date window, cost range, error type) and server-side pagination.
13. **Notification channels.** Slack/webhook on critical findings, approval requests, cap hits.
14. **OTel export.** Traces/spans for runs and tool calls.
15. **Session hardening:** rotate secret, `__Host-` cookie prefix, optional SSO.
16. **Real file/DB attach for tools** in the simulator, so drills can touch a sandbox repo.

### P2 — growth and delight
17. Public marketplace: publish agents/templates, creator profiles, payouts (Stripe Connect).
18. Agent sharing links / read-only fleet view for stakeholders.
19. Weekly email digest (opt-in) with board report and top findings.
20. Mobile approvals companion (PWA push for gate + kill).
21. Prompt library import/export (JSON, YAML) and GitHub sync.
22. Multi-run lineage view ("fork of a run") and version → run → version graph.
23. Fleet-wide SLAs with error-budget burn-down and on-call routing.
24. Cost forecasting per project with budget alerts.
25. Keyboard macro for kill-all with hold-to-confirm.
26. Theme variants: high-contrast, colour-blind-safe chart palette toggle.
27. Onboarding personalisation: role-based first-run path (engineer vs manager vs learner).
28. Localisation of the marketing/login surface (app stays English initially).

### Ideas parking lot
- "Flight recorder export" as a portable HTML report.
- Agent adversarial replay: rerun a historical task with a new prompt/model for side-by-side.
- Prompt A/B testing with statistical confidence.
- A "second pilot" review flow for prompt versions.
- Agent cost simulator ("what if we moved this agent to Gemini Flash?").
- Terminal mode for the black box.

---

## 4. Technical debt / sharp edges

| Area | Debt | Risk |
|---|---|---|
| Engine | In-process interval, single writer | Cannot scale horizontally until Postgres + worker |
| Persistence | Synchronous SQLite in route handlers | Blocks briefly under load; fine at demo scale |
| Store | JSON columns parsed in JS | Schema drift; Postgres jsonb + validation would help |
| Auth | HMAC cookie without rotation; no session revocation list | Compromised cookie valid up to 14 days |
| CSRF | Relies on SameSite=Lax + JSON-only mutations | Add same-origin assertion |
| Billing | No webhook; demo upgrade changes plan directly | Production billing incomplete |
| Analytics | Client-only events | No funnel warehouse, no server-side truth |
| Tests | Smoke is HTTP-level; no committed browser E2E | Visual regressions caught manually |
| Content | Curriculum in code, not CMS | Editing content requires a deploy |
| Retention | Displayed, not enforced | Compliance claim must be honest until janitor ships |
| Docs | Marketing/user stories may drift from code | Review each release |

---

## 5. Release checklist

- [ ] Build + smoke green on a clean DB.
- [ ] No secrets in the repo; `.env.example` current.
- [ ] Screenshots refreshed (deck, studio, academy, drawer, tunnel, light, mobile).
- [ ] Feature status tables updated.
- [ ] Docs links valid; internal overview not served publicly.
- [ ] Backup/restore path verified for the target deployment.
- [ ] Audit chain verified after a full test pass.
