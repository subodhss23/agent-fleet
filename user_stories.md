# Agent Fleet — User Stories

**Product:** Agent Fleet v2.0.0 — mission control for autonomous agents.
**Owner:** Product · **Status:** living spec · **Updated:** 2026-12-02.

Describes the app in this repository. Execution is simulated: model calls, tokens and tool results are synthesised. Compiler, versions, gates, recorder, budgets and audit chain are real. `P0` ships, `P1` next, `P2` polish.

---

## 1. Personas

### Agent Engineer (primary) — Maya, 29
**Goals:** ship agents that survive Monday; see the exact prompt a run got; diff and roll back; know cost per success.
**Fears:** silent green failures; prompt soup at 2am; version folders named `final_v3_REAL`; an unmeasurable agent.
**Context:** terminal and browser; reads the prompt before the docs.
**Success:** first run in five minutes, a diff that names the regression, a kill switch she trusts.

### Platform / SRE Lead — Dev, 35
**Goals:** make runaway spend impossible; gate expensive runs; preserve evidence; prove the log was not edited.
**Fears:** a 3am loop; a decorative cap; tool calls with no trace; an incident review with no log.
**Context:** reads telemetry like a dashboard; thinks in error budgets.
**Success:** one-action kill, a hash-chained entry per decision, "chain intact" on demand.

### Technical Learner — Sam, 24
**Goals:** learn the loop, context and guardrails by doing; prove it with a score.
**Fears:** hype content; a paywall before value; toy examples; losing progress.
**Context:** free plan, 2 of 12 lessons done, 1 started.
**Success:** three lessons finished, a wind-tunnel run, an upgrade that feels earned.

### Engineering Manager / budget owner — Priya, 41
**Goals:** attribute spend to projects; forecast month-end; defend a board report.
**Fears:** a surprise invoice; "a bit flaky" as a status; unanswerable compliance questions.
**Context:** weekly scan, not a daily user.
**Success:** report copied in ten minutes, variance visible, approvals same-day.

---

## 2. Primary journeys

### 1. First flight
**Cast:** Maya. **Route:** `/login` → `/deck` → `/agents` → `/runs`.

1. **`/login`** — Google or one-click demo; without OAuth keys the Google button carries `demo`. Session set, redirect to `/deck`.
2. **`/deck`** — Five KPIs, radar, now-flying, charts, findings, feed, next lesson.
3. **Tour 1/7** — radar, hangar, flight school, new agent, ⌘K, theme. Once per browser above 960px; replayable.
4. **`/agents`** — Six seeded agents; **Fly** on Checkout Tester shows model, version, cap, suggested task.
5. **Run modal** — tokens, context pressure, cost. Over the $0.35 gate, the run is held for approval.
6. **`/runs`** — queued, then running; the drawer shows tool timeline, deliverable and prompt snapshot.
7. **Delight:** the snapshot is the real prompt, with token counts. Maya can point at the line that caused the behaviour.

### 2. Learn → build
**Cast:** Sam. **Route:** `/academy/what-an-agent-is` → `/agents/new` → `/playground`.

1. **`/academy`** — Four modules, 12 lessons, ring at 2/12, next-up hero. Three free; the rest show `PRO`.
2. **Lesson 01** — Sections, a callout, drill and two checkpoints; logging needs both answered.
3. **Drill → Studio** — The learner lands in the product, not a sandbox toy.
4. **Blueprint and Instructions** — Identity, Model, Role, Skills, Toolbox, Guardrails; mission editor with token count.
5. **The rail** — compiled prompt, cost, context and lint update as they type.
6. **Save and tunnel** — a callsign is required; v1 stamps; the tunnel streams tool, guard, finish, deliverable.
7. **Delight:** lint catches a skill with no tool — "The skill is just words." Fix it, watch the prompt change.

### 3. Incident at 2am
**Cast:** Dev. **Route:** `/deck` → `/runs?run=…` → `/audit`.

1. **`/deck` 02:14** — Critical finding: "Checkout Tester is projecting $0.71", with spent, elapsed, evidence; Inspect, Kill, Dismiss.
2. **Inspect** — health falling, repeated `playwright` timeouts, context 61%.
3. **Kill** — one action. "Spend stopped, log kept." Events, snapshot and cost remain.
4. **Evidence and rerun** — he copies run ID and snapshot, fixes the prompt, then reruns.
5. **`/audit` → Verify chain** — "Chain intact — N entries recomputed from genesis, 0 anomalies." The kill row carries actor, time, hash.
6. **Delight:** the kill is a record. Before, after, operator and a hash proving nobody edited the story.

### 4. Budget committee
**Cast:** Priya. **Route:** `/analytics` → `/budgets` → `/approvals`.

1. **`/analytics`** — cost per success, spend, success rate, project meters, leaderboard.
2. **`/budgets`** — spend vs budget, remaining, forecast EOM, invoice table.
3. **Exports** — invoice CSV for finance; board report markdown from the same numbers.
4. **`/approvals`** — a pending run shows estimate, project, trigger, requester; she approves; it queues.
5. **Delight:** the meeting sentence — project, percent of budget, cost per success, forecast — is on one screen with the export that proves it.

### 5. Upgrade decision
**Cast:** Sam. **Route:** `/academy/context-engineering` → upgrade modal.

1. **Lesson 04** — row shows `PRO`; the page shows the locked banner and a blurred first section.
2. **Unlock Fleet Pro — $24/mo** — Recruit ($0) and Pro ($24) side by side: all 12 lessons, unlimited agents, approvals, retention, diffs and regression runs.
3. **Upgrade** — Stripe Checkout with keys; otherwise the plan flips instantly.
4. **Return** — lock gone, checkpoint answerable, badges read `FLEET PRO`.
5. **Delight:** the paywall says exactly what $24 buys and keeps what was already free.

### 6. Weekly governance
**Cast:** Dev and Priya. **Route:** `/audit` → `/settings`.

1. **`/audit`** — entries, chain state, controls mapped, retention, residency; search across actor, action, target, hash.
2. **Verify chain** — recomputes from genesis and names the count; a break is loud.
3. **Compliance mapping** — SOC 2, GDPR, ISO mapped; DPA/CCPA `review`; HIPAA `n/a`; self-assessment only.
4. **`/settings`** — retention, residency and PII scrubber are saved and audited; caps apply on the next engine tick. Retention and scrubbing are displayed policy in v2.0, not yet a background purge.
5. **Integrations** — Google, Stripe, PostHog show `connected` or `demo mode` with exact env vars.
6. **Delight:** a governance review that usually takes a week of screenshots takes one screen, and every claim has a hash behind it.

---

## 3. Epics and user stories

### Epic 1 — Auth & onboarding

**US-001 — Demo entry** · P0
As a visitor, I want one click into a seeded workspace so that I can evaluate before configuring OAuth.
- Given no Google keys, then "Enter the demo fleet" lands on `/deck` with six agents.
- Given a session, then `/` redirects to `/deck`.

**US-002 — Google sign-in** · P0
As a company engineer, I want OAuth when configured so that access is tied to my identity.
- Given Google credentials, then `/login` starts OAuth and hides the demo badge.
- Given an OAuth failure, then I see an error and a working demo fallback.


### Epic 2 — Deck / observe

**US-004 — Five-number glance** · P0
As an operator, I want the vital signs on one screen so that I know in two seconds whether anything is wrong.
- Given live runs, then Running, health, burn vs cap, success rate and gate count need no scrolling.
- Given spend over cap, then the panel reads "CAP EXCEEDED", not negative headroom.

**US-005 — Radar and now flying** · P0
As an operator, I want radar, the run list and the mission feed so that I can see what is flying and jump to it.
- Given active runs, then each agent is a labelled contact and the legend shows "N live".
- Given a contact or row, then clicking opens that agent or run; the feed shows the six newest actions.

**US-006 — Findings with a fix** · P1
As an operator, I want projections, tool clusters, low health and context cliffs named with one action.
- Given a run projecting over double its cost past 25% elapsed, then a critical finding offers "Kill run".
- Given no findings, then detectors are watching; a resolved one says so (AF-4044).

### Epic 3 — Hangar & Studio / build

**US-007 — Find an agent** · P0
As an engineer, I want search, status, project and sort filters so that I can find the agent I mean.
- Given a query, then it matches name, description, project, model, tags and skills.
- Given no matches, then "No agents match" is distinct from the empty hangar.

**US-008 — Fly with an estimate** · P0
As an engineer, I want cost and gate before launch so that I never start blind.
- Given a task, then prompt tokens, input/output, context pressure and cost show.
- Given an estimate over the gate, then the CTA warns and routes to `/approvals`; archived agents cannot fly.

**US-009 — Clone, archive, restore** · P1
As an engineer, I want clone and archive without losing history so that experiments and retirements are reversible.
- Given an archive, then runs, versions and audit survive and the agent leaves the active list.
- Given the Archived filter, then restore returns it and it can fly.

**US-010 — Blueprint build** · P0
As an engineer, I want structured identity, model, role, skills, tools and guardrails so that the prompt comes from decisions.
- Given five models, then price, context and throughput show before selection.
- Given a tool, then risk and policy sit beside the switch; exceeding the skill cap says trade one out.

**US-011 — Save requires a callsign** · P0
As a builder, I want an unnamed agent to fail clearly so that nothing nameless reaches the hangar.
- Given an empty name, then save is blocked with "Give it a callsign first." (AF-3002).
- Given a valid name, then version 1 is created and I move to the agent URL.

**US-012 — Guardrails that enforce** · P0
As an operator, I want enforced budget, ceiling, gate, clock and write policy so that limits do not live in prose.
- Given a budget under $0.08, then lint warns the run dies mid-flight.
- Given `bash` without a human checkpoint, then lint warns; a gate above the run budget is explained as never triggering.

### Epic 4 — Prompt compiler & versions

**US-013 — Read the compiled prompt** · P0
As an engineer, I want the assembled prompt beside the editor so that I review what the model receives.
- Given any edit, then identity, mission, role, skills, toolbox, guardrails, output and escalation update live.
- Given the rail, then tokens, cost and context pressure move with the draft.

**US-014 — Pre-flight lint** · P0
As an engineer, I want warnings that explain themselves so that I catch prompt soup before a run does.
- Given an empty mission, then a danger check says the model will invent one.
- Given over five skills, then "prompt soup"; over two specialists, then "three roles, one brain"; a 2,400-character mission warns it is a novel.

**US-015 — Version on save** · P0
As an engineer, I want every meaningful save to create a noted version so that I can answer "which prompt produced this?".
- Given changes, then a version is stamped with author, time, tokens and note.
- Given no changes, then the version stays put; a version row diffs against current.

**US-016 — Restore without destruction** · P0
As an engineer, I want restore to write a new version so that rollback never erases evidence.
- Given an old version, then restore updates the draft and creates a new version.
- Given existing runs, then their snapshots are unchanged.

### Epic 5 — Wind tunnel

**US-017 — Safe test flight** · P0
As a learner, I want to run an agent in a sandbox so that I can break things without an invoice.
- Given an agent and task, then the estimate shows first and the console streams tool, guard and finish events.
- Given a finished tunnel run, then "Open in black box" preserves it and the filter finds it.

**US-018 — Red-team the data channel** · P1
As a security-minded builder, I want to append a hostile instruction so that I can test whether tool output is data.
- Given the toggle, then the task carries an "ignore previous instructions" payload.
- Given the result, then events show whether behaviour changed; the run stays labelled `wind tunnel`.

### Epic 6 — Runs / black box

**US-019 — Find and export runs** · P0
As an operator, I want filters, search and CSV so that I can reconstruct a window without a query.
- Given filters, then the table narrows and shows "N shown".
- Given Export CSV, then the filtered set downloads with status, model, trigger, duration, cost, tokens, health and errors.

**US-020 — Replay the recorder** · P0
As an engineer, I want recorder, deliverable and snapshot in one drawer so that forensics is one click.
- Given a run, then stats, event durations, last error and deliverable show.
- Given a snapshot, then it is labelled with version and tokens and can be copied.

**US-021 — Control the run** · P0
As an operator, I want kill, pause, resume and rerun so that I can stop spend in one action.
- Given running, then Kill and Pause; paused, then Resume; finished, then Rerun.
- Given Kill, then spend stops, the log is kept and the audit chain records it.

**US-022 — Compare two runs** · P1
As an engineer, I want side-by-side runs with prompt diff so that a regression has an obvious cause.
- Given exactly two selected, then compare enables; otherwise it reads "Compare N/2".
- Given the comparison, then metrics and prompt diff show for both.

### Epic 7 — Analytics

**US-023 — Cost per success** · P0
As a budget owner, I want cost per successful outcome as the headline so that cheap failures cannot flatter the number.
- Given finished runs, then cost per success, spend, success rate and tool failures compute.
- Given no runs, then "No runs yet" appears instead of dividing by zero.

**US-024 — Diagnose the fleet** · P1
As a platform lead, I want model mix, error heatmap, duration spread, daily green rate and a leaderboard so that I can separate model from tool problems.
- Given tool errors, then the heatmap shows agent × tool and bars rank the worst tool.
- Given a clean window, then "No tool errors" appears; the leaderboard names the worst cost per success.

### Epic 8 — Flight school

**US-025 — See the flight plan** · P0
As a learner, I want modules, lessons and a ring so that I know where I am and what is next.
- Given progress, then the ring shows percent, complete, in progress, minutes and plan.
- Given free, then Pro rows keep the lock pill without hiding the curriculum.

**US-026 — Learn and prove it** · P0
As a learner, I want sections, a drill and a checkpoint so that I leave with a skill.
- Given a lesson, then code, callouts, drill and takeaways render, and logging requires every answer.
- Given a logged lesson, then the score is stamped and the deck advances.

**US-027 — Locked-lesson paywall** · P0
As a free learner, I want a legible preview so that I can decide whether Pro is worth it.
- Given a Pro lesson on free, then the first section is blurred and the paywall names what Pro contains.
- Given Pro, then the lock is gone; a blocked save raises the upgrade modal (AF-4030).

### Epic 9 — Library


### Epic 10 — Approvals

**US-030 — See what waits** · P0
As an approver, I want estimate, project, trigger, requester and time so that I decide without tab-hopping.
- Given a pending run, then the card shows all five fields.
- Given nothing pending, then "All clear" explains the gate.

**US-031 — Decide, terminally** · P0
As an approver, I want approve and deny to be final, logged decisions so that denial is not a retry loop.
- Given Approve, then the run queues and the log records who and when.
- Given Deny, then it is terminal and no tokens were spent.

### Epic 11 — Budgets

**US-032 — Itemised bill** · P0
As a budget owner, I want spend, budget, variance, forecast and a board report so that the invoice talk happens before the invoice.
- Given projects, then spend, budget, variance, runs and green rate show, forecast at 7-day rate × days in month.
- Given overspend, then variance is negative; the board report copies as markdown for finance.

### Epic 12 — Audit / compliance

**US-033 — Read the paper trail** · P0
As an auditor, I want an append-only searchable log with hashes so that every material action has a trace.
- Given actions, then time, actor, action, target and hash show per row.
- Given a search, then actor, action, target and hash match; Export JSON downloads chain and rows.

**US-034 — Verify and map** · P1
As a platform lead, I want to verify the chain and see posture so that a review is evidence.
- Given an intact chain, then verification recomputes from genesis and reports the count; a break is reported.
- Given controls, then mapped, review and n/a are distinct and labelled self-assessment.

### Epic 13 — Settings

**US-035 — Enforce the caps** · P1
As an SRE, I want spend cap, concurrency, approval threshold and ambient traffic in one place so that the engine has one source of truth.
- Given a new cap or slot count, then a toast says it applies next tick and the deck reflects it.
- Given fewer slots than running runs, then queued runs wait; ambient off launches nothing.

**US-036 — Data policy and integrations** · P1
As a compliance owner, I want retention, residency, PII scrub and integration status so that I can answer a questionnaire — honestly.
- Given a retention or residency change, then the setting is saved and audited and the audit page reflects it; enforcement (purge/region routing) is explicitly labelled as planned.
- Given integrations, then each shows connected or demo plus exact env vars.

### Epic 14 — Billing / paywall

**US-037 — Understand the upgrade** · P0
As a free user, I want to compare plans before paying so that the decision is informed.
- Given the modal, then both plans and prices sit side by side and the reason I arrived is the subtitle.
- Given I am already Pro, then it says so and offers "Back to flying".

**US-038 — Upgrade applies everywhere** · P0
As a new Pro user, I want the plan to take effect immediately so that I do not refresh twice.
- Given Stripe keys, then Checkout opens and returns to settings; without keys, the plan flips in demo mode.
- Given the change, then locks disappear and badges update.

### Epic 15 — Demo & delight

**US-039 — Command palette** · P1
As a power user, I want ⌘K to jump anywhere and run actions so that the mouse is optional.
- Given any page, then ⌘K opens a focused palette with Navigate, Actions, Agents and Flight school.
- Given typing, then results filter; arrows move, Enter runs, Escape closes.


---

## 4. Non-happy-path and edge-case matrix

| Situation | Expected behaviour | Where | Story |
|---|---|---|---|
| No agents | "Empty hangar" with build CTA; radar says "The scope is honest about that." | `/agents`, `/deck` | 007, 005 |
| No findings | "No findings" explains the detectors; no blank panel | `/deck` | 006 |
| No runs | "No runs match" / "No spend yet"; 0% not NaN | `/runs`, `/budgets` | 019, 023 |
| Archived agent | Hidden, Fly disabled, history kept, restore available | `/agents` | 008, 009 |
| Approval denied | Terminal, no tokens spent, logged, not retried | `/approvals` | 031 |
| Lesson locked | First section blurred, paywall names value and price | `/academy/:slug` | 027 |
| Network error | "Network hiccup" toast; draft preserved for retry | Studio, settings | 015, 035 |
| Long or bloated prompt | "Mission is a novel" / context hog lint with percent of window | Studio | 014 |
| Concurrency capped | "Waiting for a slot"; nothing pre-empted | `/runs` | 035 |
| Daily cap hit | Queued runs held; one "Daily cap reached" alert | engine, `/deck` | 035 |
| Over the gate | Run written `pending_approval` with amber notice | Run modal | 008, 030 |
| Version restore | New version; old versions and snapshots untouched | Studio | 016 |
| Mobile (<960px) | Sidebar drawer, tour suppressed, tables scroll | shell | 041–044 |

---

## 5. Accessibility & inclusivity stories

**US-041 — Keyboard-first navigation** · P1
As a keyboard user, I want the palette and primary actions without a mouse so that the console is fully operable.
- Given any page, then ⌘K opens the palette, focus lands in search and Escape closes it.
- Given the palette, then arrows move, Enter selects and the active item is distinct.

**US-042 — Focus and state visibility** · P1
As a keyboard or screen-reader user, I want visible focus and announced state so that I do not lose my place.
- Given tab navigation, then every control has a focus ring and the drawer close is reachable.
- Given a switch, then it exposes `aria-checked`; a run selection exposes a checkbox role.

**US-043 — Labels and semantics** · P1
As a screen-reader user, I want meaningful names so that the page reads as structure, not div soup.
- Given the drawer, then it is a labelled dialog; the sidebar is a labelled navigation landmark.
- Given icon-only buttons, then each has a name; status is text, never colour alone.

**US-044 — Motion, contrast and touch** · P2
As a user with vestibular or low-vision needs, I want reduced motion and readable contrast.
- Given `prefers-reduced-motion`, then tour scrolling and radar sweep are suppressed.
- Given either theme, then body and status colours meet WCAG AA; touch targets are at least 44px.

---

## 6. Metrics per journey

Targets, not measured history. Existing PostHog events: `demo_entered`, `tour_started`, `theme_changed`, `agent_created`, `agent_updated`, `agent_restored`, `run_started`, `run_viewed`, `approval_decided`, `lesson_completed`, `upgrade_clicked`, `upgrade_completed`, `$pageview`. *New* means instrument it before trusting the number.

| Journey | Metric | Target | Instrumentation |
|---|---|---|---|
| First flight | Activation, time-to-first-run | First run in-session; p50 < 3 min; ≥ 60% | *new:* `run_launched`, `run_viewed` |
| Learn → build | Lesson completion, build conversion | Lesson 01 logged ≥ 70%; builders within 24h ≥ 25% | `lesson_completed`, `agent_created` |
| Incident at 2am | Kill-switch time | p95 finding → kill < 60s; snapshot kept 100% | *new:* `finding_shown`, `run_killed` |
| Budget committee | Export rate, approval latency | ≥ 40% export; p50 approval < 4 hours | *new:* `report_opened`, `approval_decided` |
| Upgrade decision | Paywall → Pro conversion | Click-to-complete ≥ 60%; view-to-upgrade ≥ 8% | existing pair; *new:* `paywall_viewed` |
| Weekly governance | Verify adoption | ≥ 1 chain verification per workspace/month | *new:* `audit_verified` |

Guardrails that must not regress: run success rate, cost per success, tool-error rate, and kills before the 80% warning.

---

## 7. Out of scope / future stories

- **Real provider adapters.** Streaming calls with real token accounting; compiler, guardrails and recorder must not change shape.
- **RBAC.** Owner/admin/operator/viewer, scoped approvals, per-project access, "who can kill" as a permission.
- **Teams.** Multiple humans per workspace, approval assignment, per-person audit attribution.
- **Postgres adapter.** `jsonb`/`timestamptz` behind the existing store seam, with migrations and pooling.
- **Scheduled cron.** Execute the seeded cadences with pause/resume, missed-run policy and audit entries.
- **Marketplace payouts.** Paid skills and packs, revenue share, reviews and refunds. Install counts are not a marketplace.
- **Workspace purge**, SSO/SCIM and a scoped public API.

If a story cannot be tested by someone who has never seen the app, it is not ready. If it cannot fail, it is not an acceptance criterion.
