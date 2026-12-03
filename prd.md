# PRD — Agent Fleet v2.0

**Status:** Implemented in this repository (local demo).
**Owner:** Product / Founding engineer.
**Last updated:** December 2026.
**One-liner:** Mission control for autonomous agents — learn the loop, build the agent, watch the run, govern the spend.

---

## 1. The problem

Everyone can wire a model to a tool and call it an agent. Almost nobody can answer the questions that follow:

1. **Why did it do that?** The prompt changed, the tool failed, the context filled. Which one?
2. **What did it cost, per outcome?** Tokens are easy to count. Cost per successful outcome is the number the business actually spends.
3. **Can I stop it?** At 2am, with a runaway loop, can a human kill the spend from a phone without reading a log first?
4. **Would I let it touch production?** Guardrails, approval gates and a paper trail are the difference between a demo and infrastructure.
5. **Do I actually know how this works?** Most people learning agents are handed a framework and no mental model. They ship vibes, then debug for a week.

Existing observability tools are built for teams already deep in the problem. They are expensive to adopt, assume a live model integration, and teach nothing. Meanwhile courses teach prompting but stop before the recorder, the budget and the incident.

**Agent Fleet takes the opposite bet:** the best way to learn agents is to operate one, in a console that makes the loop legible. Learn → build → run → govern, in one place, with a safe simulated engine and a production-shaped control surface.

## 2. Vision

A single pane of glass where a technically serious person can:

- Understand the mechanics of an agent by **flying one**, not by watching a video.
- **Compose** an agent from a role, skills, tools and hard guardrails, and see the exact compiled prompt before a token is spent.
- **Run** it safely, watch every tool call, and kill it without ceremony.
- **Govern** cost, approvals, retention and audit like the infrastructure it is.
- **Learn** from the failures, with lessons that assume you are an adult who reads logs.

Positioning statement: *For AI engineers and technical builders who are past the demo phase, Agent Fleet is a learn-and-operate console for agents that makes the prompt, the run and the spend legible — without requiring a provider key to start.*

## 3. Who it is for

| Persona | Context | What they need | Success |
|---|---|---|---|
| **Agent Engineer** (primary) | Shipping one to five agents in a product team | Prompt versioning, run forensics, a kill switch, budget visibility | Finds the cause of a bad run in under five minutes |
| **Platform / SRE lead** | Inherits agents as production workloads | Approvals, spend caps, audit trail, error budgets | No surprise invoice; incident notes are evidence-backed |
| **Technical learner** | Senior dev moving into agent engineering | A real console to practise on, lessons that go past prompting | Builds and runs a versioned agent end to end in one sitting |
| **Engineering manager / budget owner** | Owns the AI line item | Cost per successful outcome, project chargeback, board-ready report | Justifies or cuts a project with numbers, not vibes |
| **Curious nerd** (secondary) | DMs, Discord, HN | Delight: radar, flight recorder, diff, dark/light, keyboard-first | Sends the screenshot to a friend |

## 4. Jobs to be done

- *When a run goes sideways, I want to stop it and see exactly what happened, so I can decide whether to rerun, patch or abandon.*
- *When I change a prompt, I want a version and a diff, so I can roll back without archaeology.*
- *When I add an agent to a project, I want to know the worst-case spend and which tool is the risk, so I can gate it before launch.*
- *When I am learning, I want a safe playground and a curriculum with drills, so I can make mistakes without a bill.*
- *When finance asks, I want cost per success and an invoice-ready split, so the conversation is about outcomes.*

## 5. Goals and non-goals (v2.0)

**Goals**
- Ship a complete learn→build→run→govern loop that works locally with `npm install && npm run dev`, no keys.
- Make the compiled prompt an inspectable artifact: sections, tokens, cost estimate, lint findings.
- Make every meaningful action durable, versioned and auditable.
- Look and feel like a premium mission-control product, with a real light theme, responsive layout and keyboard support.
- Demonstrate production paths for Google auth, Stripe billing and PostHog analytics without requiring them in demo mode.
- Provide the full documentation set (product, architecture, design, security, tests, deploy, marketing, prompts).

**Non-goals (v2.0)**
- Live model-provider execution (OpenAI/Anthropic/etc). The engine simulates execution; adapters are planned.
- Multi-tenant workspaces, RBAC, SSO/SCIM, team invites.
- Public marketplace with payouts.
- Real cron execution for schedules.
- Hosted SaaS operation, billing reconciliation, tax handling.

## 6. Experience pillars

1. **Legible.** Nothing important is hidden. The prompt is rendered, the run is replayed, the hash chain is verifiable.
2. **Safe by default.** Read-only tools, approval gates, spend caps and a kill switch come before convenience.
3. **Honest.** Simulated execution is labelled as simulated. No fake "connected to OpenAI" badge.
4. **Fast to first value.** Demo sign-in, seeded fleet, tour, one-click run — first flight under 90 seconds.
5. **Delightful to experts.** Monospace telemetry, proper diffs, keyboard palette, a radar that sweeps, copy that sounds like a person.

## 7. Functional requirements

### 7.1 Authentication & onboarding
- **FR-01** Sign in with Google OAuth when `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are set; otherwise allow a one-click demo session. Sessions are signed HTTP-only cookies.
- **FR-02** Protected routes redirect unauthenticated visitors to `/login`; APIs return `401`.
- **FR-03** First visit to `/deck` starts a 7-step product tour (radar, KPIs, hangar, academy, new agent, palette, theme). Skip/dismiss is remembered; replay from topbar and settings.
- **FR-04** Seed a demo workspace on first run: 6 agents with versions, ~30 runs (live + historical), one pending approval, two completed lessons, a started lesson, and an audit chain.

### 7.2 Flight deck (observe)
- **FR-10** Five live KPIs: running/slots, fleet health, burn today vs cap, success rate, approvals pending.
- **FR-11** Fleet radar: one blip per agent, live pulse when running; legend with live counts; click opens the agent.
- **FR-12** "Now flying" list: running, paused, queued and pending runs with progress, status, speed and cost; click opens the run in the black box.
- **FR-13** Spend and throughput charts (live SSE series), context-pressure meters, error rate.
- **FR-14** Copilot findings with inspect/fix/dismiss, mission feed, and a next-lesson card.
- **FR-15** Demo controls: inject a synthetic tool fault; kill all running agents behind a confirmation.

### 7.3 Hangar & Agent Studio (build)
- **FR-20** List agents with search, project filter, active/archived/all, sort; show runs, green rate and spend; clone and archive/restore.
- **FR-21** Create/edit an agent with: name, description, project, tags, model (5 with real pricing and context), 1 primary specialist (of 12), up to 8 skills (of 16), up to 8 tools (8 defined, with risk and policy), and guardrails.
- **FR-22** Guardrails: per-run budget, output ceiling, approval threshold, wall clock, human-in-the-loop, filesystem writes, network allowlist, output contract.
- **FR-23** Live compiled prompt preview grouped into sections (identity, mission, specialist, skills, toolbox, guardrails, output, escalation) with token count, projected cost and context pressure.
- **FR-24** Pre-flight lint: empty mission, prompt soup, contradictory roles, skill without tool, context hog, tight budget, approval gate above budget, missing description.
- **FR-25** Save creates an immutable version with author, timestamp and note; the agent's current version increments. Diff any version against the current prompt; restore writes a new version.
- **FR-26** Start a run from Studio/Hangar with a task, live estimate, approval-gate warning and projected cost.
- **FR-27** Template strip on creation; templates also installed from the Library.

### 7.4 Wind tunnel (safe run)
- **FR-30** Choose an agent, a task (presets plus free text), see the compiled prompt size, projected cost and cap.
- **FR-31** Launch a sandbox run that starts immediately (does not wait for concurrency), streams compiled-prompt/tool/finish events and a generated deliverable into a console.
- **FR-32** Red-team toggle appends an indirect prompt-injection payload to test whether tool output is treated as data.
- **FR-33** Every tunnel run is a real recorder entry with mode `playground`, visible in the black box and recent tunnel history.

### 7.5 Black box (runs)
- **FR-40** Table of runs with agent/task, status, model, duration, tokens, cost, health, trigger; filters for live/green/red/tunnel and by agent; search; CSV export.
- **FR-41** Run drawer: stats, prompt snapshot, flight-recorder timeline (run, prompt, tool calls, failures, finish), deliverable, and controls (kill, pause, resume, rerun).
- **FR-42** Compare two runs: metrics side by side and a prompt diff.
- **FR-43** Live runs update in the drawer while open.

### 7.6 Analytics
- **FR-50** KPIs: runs, success rate, cost per success, average duration, tool failures.
- **FR-51** Spend by day (with live toggle), model mix, errors by tool, duration spread, daily green rate, error heatmap, project budget bars, agent leaderboard with cost per success.
- **FR-52** Honest note that telemetry is simulated in this build.

### 7.7 Flight School (learn)
- **FR-60** Four modules, twelve lessons; first three free, the rest require Fleet Pro. Progress ring, minutes, status.
- **FR-61** Lesson reader: objective, sections with prose/lists/code/callouts, a hands-on drill linking into the product, a two-question checkpoint with explanations, takeaways, field rule.
- **FR-62** Completing a lesson (all questions answered) writes progress and score; revisiting shows the logged score.
- **FR-63** Locked lesson shows a Pro banner, blurred preview and upgrade CTA; server/API also enforce the gate (`AF-4030`).

### 7.8 Library
- **FR-70** Tabs for Templates (6), Skills (16) and Specialists (12), with search, category filter, install counts and usage in the current fleet.
- **FR-71** Use a template → Studio prefilled. Install a skill/specialist into an existing agent via a picker → creates a new version with a note.

### 7.9 Governance
- **FR-80** Approval gate: runs whose pre-flight estimate exceeds `approvalThreshold` are created `pending_approval`; approve → queued, deny → cancelled. Decisions are logged and shown.
- **FR-81** Budgets: spend vs budget per project, forecast from a 7-day run rate, invoice table, CSV export, board report markdown (copy/download).
- **FR-82** Audit: every create/update/version/run/kill/approval/settings action is appended to a SHA-256 hash chain; verify chain in-app; export JSON; compliance self-assessment and data-governance summary.
- **FR-83** Settings: workspace name, spend cap, concurrency, approval threshold, ambient traffic; retention, residency, PII scrub; integration status for Google/Stripe/PostHog; provider price table; theme; plan; sign-out; workspace JSON export.
- **FR-84** Environment-driven integrations report `connected` or `demo mode` honestly.

### 7.10 Billing & plan
- **FR-90** Free "Recruit" plan: 3 lessons, demo fleet, tunnel, 7-day retention. Fleet Pro at $24/mo: all lessons, unlimited agents/versions, approvals, budgets, 90-day retention.
- **FR-91** Upgrade modal opens from locked lessons, sidebar plan card, settings and Academy. With Stripe keys, opens Checkout; without, applies the demo upgrade instantly with a clear note.
- **FR-92** Plan is stored per user and enforced server-side for lessons.

### 7.11 Platform & polish
- **FR-100** Live SSE stream (`/api/stream`) with heartbeat and reconnect; snapshot API for initial/fallback load.
- **FR-101** Dark "night shift" and light "paper chart" themes, persisted before first paint; responsive down to 390px; reduced-motion support.
- **FR-102** Command palette (⌘K) for navigation, agents, lessons, theme and tour; toasts for every async action.
- **FR-103** PostHog events for page views, agent created, run started, lesson completed, upgrade clicked/completed, tour started, theme changes (only when a key exists).
- **FR-104** Documentation set and one-command smoke test.

## 8. Non-functional requirements

- **NFR-1 Performance:** snapshot broadcast every 2s; page TTI under ~2s on a laptop; first-load JS under ~150kB.
- **NFR-2 Reliability:** engine hydrates active runs after a restart; run state persisted every tick; SSE reconnects automatically.
- **NFR-3 Accessibility:** keyboard palette, visible focus rings, labelled controls, `prefers-reduced-motion`, contrast designed for both themes.
- **NFR-4 Security:** signed sessions, server-side paywall, parameterized SQL, escaped user content, hash-chained audit, no secrets in the DB.
- **NFR-5 Portability:** local-first; no provider keys required; environment-driven Google/Stripe/PostHog; portable SQL schema (SQLite in this release, Postgres seam documented).
- **NFR-6 Honesty:** simulated execution is labelled in the UI and docs.

## 9. Success metrics

| Metric | Definition | Target (first 90 days) |
|---|---|---|
| Activation | Demo sign-in → first run launched in one session | ≥ 55% |
| Time to first run | Login → first run created | < 90 seconds |
| Learning activation | First lesson completed | ≥ 40% of activated users |
| Lesson completion | Lessons logged / lessons started | ≥ 50% |
| Week-2 retention | Return within 7 days of first use | ≥ 25% |
| Upgrade intent | Locked-lesson or plan CTA clicks | ≥ 12% of activated |
| Upgrade conversion | Demo/pro users / activated | ≥ 3% |
| Governance usage | Approvals, budgets or audit used | ≥ 30% of activated |
| Demo credibility | Feedback mentioning "feels real" | qualitative |

## 10. Constraints & dependencies

- Node ≥ 22.5 for `node:sqlite`.
- Single process owns the SQLite writer; multi-replica deployments require the Postgres adapter.
- Google OAuth verification and Stripe products must be created by the operator.
- Self-hosted fonts and no runtime CDN dependency (offline-friendly).
- Simulated engine means no real token spend; costs are priced from the published per-1M rates in `lib/constants.js`.

## 11. Risks & mitigations

| Risk | Mitigation |
|---|---|
| "Another observability tool" fatigue | Lead with the learning loop and the demo; make the product legible in 20 seconds |
| Demo feels fake | Label simulation, but make versions, guardrails, audit and budgets real; show prompt snapshots |
| Crowded category | Differentiate on learn + govern + design; not a generic trace viewer |
| Free users never convert | Paywall at lesson 4 (value already demonstrated), Pro tied to outcomes (retention, versions, approvals) |
| Local SQLite limits scaling | Document single-writer constraint, ship a Postgres migration path |
| Agent incidents from demo controls | Destructive actions are confirmed; demo data is disposable; kill switch is logged |

## 12. Roadmap

**Now (v2.0)** — this repo: learn/build/run/govern loop, demo auth, simulated engine, paywall, themes, tour, docs.

**Next (v2.1)** — real provider adapters behind the engine seam; Postgres adapter; eval harness (golden sets and pass rules) linked to versions; scheduled runs via a worker; team workspaces and basic RBAC; CSV/OTel export.

**Later (v3)** — marketplace with creator payouts, canary version routing, fleet-level SLAs, SSO/SCIM, SOC 2 evidence packs, mobile companion for approvals and kill.

## 13. Open questions

- Should Pro gate *agents* or only learning + governance? Current: unlimited agents (the habit matters more than the cap).
- Is the wind tunnel's simulated result enough, or do learners need a "bring your own key" toggle in v2.1?
- Should the public landing page be separate from `/login`? Currently `/login` carries the pitch.
- Do we charge per seat or per workspace at Team tier? Pending first ten customers.
