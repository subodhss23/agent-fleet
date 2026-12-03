# Test Plan & Cases — Agent Fleet v2.0

The app is local-first and deterministic enough to test by hand; the server is a simulation with real persistence. This document is the test contract: what must work, how to verify it, and what is deliberately out of scope.

---

## 1. Strategy

| Layer | What | Tool | When |
|---|---|---|---|
| Build integrity | Type/JSX compilation, route graph | `npm run build` | Every change |
| API + page smoke | Auth, all routes, CRUD/version/restore/archive, approval gate, lesson gate, settings, audit chain | `npm run smoke` (`scripts/smoke.mjs`) | Every change, before deploy |
| Manual exploratory | Visual, interaction, edge cases, themes, responsive | Browser | Before release |
| Browser E2E (optional) | Full click flows (tour, studio save, run drawer, wind tunnel) | Playwright (not bundled) | Release candidates |
| Security | Session, authz, XSS, injection, CSRF, secrets | Manual + review | Release + security changes |
| Accessibility | Keyboard, focus, labels, contrast, reduced motion | Manual | Release |
| Performance | Snapshot cadence, page TTI, bundle size | DevTools | Release |

**Prerequisites:** Node ≥ 22.5, `npm install`, `npm run dev` on `http://localhost:3102`. Start from a clean DB (`npm run reset-db` with the server stopped) for seed-dependent cases.

### Automated suite

```bash
npm run build      # must exit 0
npm run dev        # terminal 1
npm run smoke      # terminal 2 — 30+ assertions
```

The smoke suite covers: unauthenticated redirect + 401; demo session cookie; all 13 pages return the expected marker; snapshot/runs/analytics/audit/report APIs; agent create → update (v2) → versions → restore (v3) → duplicate → gated run → approve → archive; free lesson completion and Pro gate response; settings update; audit chain verification. It creates test agents; reset the DB afterwards if you want pristine seed data.

---

## 2. Test cases

IDs are stable. `TC-A` auth/onboarding, `TC-D` deck, `TC-B` build/studio, `TC-R` runs/tunnel, `TC-L` learning, `TC-G` governance, `TC-P` platform, `TC-SEC` security, `TC-A11Y` accessibility.

### Auth & onboarding

| ID | Case | Steps | Expected |
|---|---|---|---|
| TC-A-01 | Demo sign-in | Open `/login`, click “Enter the demo fleet” | Redirects to `/deck`; sidebar shows Demo Pilot; LIVE pill connects; no console errors |
| TC-A-02 | Unauthenticated route | Open `/deck` in a private window | Redirect to `/login` |
| TC-A-03 | Unauthenticated API | `GET /api/state` without cookie | `401 {ok:false,error:"AF-4010"}` |
| TC-A-04 | Session persists | Sign in, reload `/settings`, reopen tab | Still signed in; cookie is HTTP-only |
| TC-A-05 | Logout | Settings → Sign out → confirm | Session cleared, `/login`; back button does not reveal app data |
| TC-A-06 | First-run tour | Fresh browser localStorage, open `/deck` | Tour appears after ~1s; 7 steps; Skip dismisses; marker stored; reload does not auto-open |
| TC-A-07 | Tour replay | Topbar `?` or Settings → Replay | Tour opens at step 1; Esc does not leave the page stranded |
| TC-A-08 | Google not configured | Click Google button with no env | Demo login works; login shows a precise “not configured” note if directed there |
| TC-A-09 | Production guard | `NODE_ENV=production` with `AF_AUTO_LOGIN_EMAIL` set | Auto-login is ignored; must authenticate |

### Flight deck

| ID | Case | Steps | Expected |
|---|---|---|---|
| TC-D-01 | KPI strip | Open `/deck` | 5 KPIs with live values; running count respects concurrency; burn shows `$ / $cap`; approvals badge |
| TC-D-02 | Radar blips | Inspect radar | One blip per agent; running blips pulse; legend counts; click opens that agent’s Studio |
| TC-D-03 | Now flying | Wait 4s | Live rows update elapsed/tokens/cost; running progress advances; pending shows awaiting approval and estimate |
| TC-D-04 | Kill all | Click Kill all → confirm | Running runs become cancelled; toasts; activity feed; spend stops; audit entries written |
| TC-D-05 | Inject fault | Click Inject fault with a live run | A tool error event appears on a running run; health drops; alert; no crash if nothing is running (warning toast) |
| TC-D-06 | Findings | Wait for a run to finish badly / trigger a cluster | Finding card with severity, body, evidence and fix/dismiss; resolving removes it |
| TC-D-07 | Charts | Scroll to charts | Spend and throughput render from series; projection dashed amber; context meters; no NaN/undefined |
| TC-D-08 | Next lesson card | Complete lesson 3, return to deck | Card points at the next incomplete lesson; locked shows Pro and opens upgrade |

### Hangar & Studio

| ID | Case | Steps | Expected |
|---|---|---|---|
| TC-B-01 | Hangar load | `/agents` | 6 seeded agents with role, model, tags, runs, green %, spend, live badges; filters and sort work |
| TC-B-02 | Search | Query “playwright” / “acme” | Filters to matching agents; clear restores |
| TC-B-03 | Archived view | Archive an agent → Archived tab | Agent hidden from Active; visible in Archived; restore returns it |
| TC-B-04 | Create blank | `/agents/new` → name → Instructions → prompt → Create agent | Creates v1; URL becomes `/agents/ag_...`; audit row; toast; sidebar report shows it |
| TC-B-05 | Create from template | Library → Use template | Studio prefilled with role/skills/tools/model/prompt/project; create succeeds |
| TC-B-06 | Prompt save | Edit core prompt → Save version | Version increments; note saved; toast reports the new version; reload persists |
| TC-B-07 | No-op save | Open a saved agent, press Save without changes | “No changes” warning; no version created |
| TC-B-08 | Compiler preview | Change model/role/skills/tools | Preview sections update; token count, projected cost and context % change; copy button copies exact prompt |
| TC-B-09 | Lint | Load 6+ skills, remove playwright tool, empty mission | `danger`/`warn`/`info` findings appear with explanations; no console error |
| TC-B-10 | Model switch | Select each of 5 models | Prices/context/tier update; estimate changes; no crash |
| TC-B-11 | Guardrails | Set budget $0.05, max tokens 64000, disable human-in-loop with bash | Lint warnings/errors reflect it; estimate uses the new ceiling |
| TC-B-12 | Version diff | Versions → Diff on older version | Line diff renders add/remove; no empty diff when changed |
| TC-B-13 | Restore | Restore v1 | Creates a new version with the old content; toast; current prompt reverts |
| TC-B-14 | Duplicate | Clone an agent | New agent “(copy)” with v1; original untouched |
| TC-B-15 | Archive | Archive with confirmation | Removed from active list; runs/versions retained; can restore |
| TC-B-16 | Validation | Empty name / empty task | Save blocked or API error `AF-3002`; run modal toast; no partial write |
| TC-B-17 | Long prompt | Paste ~20k chars | Clamped at 20k; token estimate and context warning; no layout break |

### Runs, wind tunnel & black box

| ID | Case | Steps | Expected |
|---|---|---|---|
| TC-R-01 | Start run | Studio → Fly → task → Launch | Run created; navigates to `/runs`; toast; row appears with status queued/running; estimate matches modal |
| TC-R-02 | Approval gate | Lower threshold to $0.01, start a run | Created `pending_approval`; no tokens; appears in Approvals; scheduler does not start it |
| TC-R-03 | Approve | Approvals → Approve | Status queued; decision logged; scheduler starts when a slot frees; audit row |
| TC-R-04 | Deny | Approvals → Deny | Cancelled; no tokens; logged; cannot be approved again |
| TC-R-05 | Drawer | Click any run row | Stats grid, flight recorder, prompt snapshot, deliverable; close via X, Esc, scrim |
| TC-R-06 | Kill live run | Drawer → Kill | Status cancelled; spend stops; later events stop; audit operator recorded |
| TC-R-07 | Pause/resume | Drawer on a running run → Pause → Resume | Status changes; elapsed does not advance while paused |
| TC-R-08 | Rerun finished | Drawer on a completed run → Rerun | New run created with the same task; toast; old run untouched |
| TC-R-09 | Compare | Select two runs → Compare | Metrics side by side + prompt diff; works for live and historical |
| TC-R-10 | CSV export | Export CSV | File contains filtered runs with headers, quoting for commas |
| TC-R-11 | Filters | Live/Green/Red/Wind tunnel + agent | Correct subsets; count updates; empty state if none |
| TC-R-12 | Wind tunnel start | `/playground` → choose agent → Run | Starts immediately (does not wait for concurrency); console streams prompt/tool/finish events; result appears |
| TC-R-13 | Red-team toggle | Enable and run | Task contains injection payload; run is recorder-visible; no crash |
| TC-R-14 | Tunnel history | Recent tunnel runs | Shows playground runs; click opens black box |
| TC-R-15 | Error resilience | Stop the dev server mid-run | Client shows SYNC/error; restart rehydrates runs; no blank screen |

### Flight school

| ID | Case | Steps | Expected |
|---|---|---|---|
| TC-L-01 | Academy overview | `/academy` | Hero, progress ring, 4 modules, 12 lessons, 2 completed from seed, Pro badges on locked |
| TC-L-02 | Lesson read | Free lesson | Objective, sections, code/callout where defined, drill, quiz, takeaways, prev/next |
| TC-L-03 | Quiz + log | Answer both questions correctly → Log lesson | Score 100%; status logged; sidebar/sidebar plan count updates; API persists |
| TC-L-04 | Locked lesson | Open lesson 4 as free | Pro banner, blurred preview, upgrade CTA; no sections/quiz exposed |
| TC-L-05 | Locked API | `POST /api/lessons/progress` for a Pro lesson as free | `403 AF-4030`; progress unchanged |
| TC-L-06 | Already logged | Reopen a completed lesson | Shows logged state and stored score; quiz can be retaken |
| TC-L-07 | Upgrade | Unlock → modal → Upgrade | Demo: plan becomes Pro, locked lesson unlocks after refresh, sidebar shows FLEET PRO |
| TC-L-08 | Progress total | Complete lessons | Plan card and Academy ring percentages update; minutes accumulate |
| TC-L-09 | Lesson nav | Prev/next | Moves between lessons; scrolls to top; no broken slugs |

### Governance

| ID | Case | Steps | Expected |
|---|---|---|---|
| TC-G-01 | Approvals empty | No pending runs | “All clear” with useful copy and a Fly link |
| TC-G-02 | Decision feed | Approve/deny | Shows actor, action, estimate, timestamp/date; sorted newest first |
| TC-G-03 | Budgets KPIs | `/budgets` | Spend vs allocation, remaining, forecast (7-day run rate), cost per success |
| TC-G-04 | Budget bars | Inspect | Each project vs budget, warn/over colours, accessible values |
| TC-G-05 | Invoice CSV | Export | Valid CSV with project, budget, spend, variance, runs, tokens, success/fail |
| TC-G-06 | Board report | Open report | Markdown with numbers, project table, decisions, honest closing note; copy works |
| TC-G-07 | Audit table | `/audit` | Rows with time, actor, action, target, hash; search works |
| TC-G-08 | Verify chain | Verify chain | Banner “chain intact” with rechecked count; `chain.ok` true |
| TC-G-09 | Tamper detection | Stop server, modify a hash in `audit` SQLite, restart, verify | Verification fails and identifies the broken row (never do this on real data) |
| TC-G-10 | Governance controls | Residency/retention/PII | Persist via settings API; audit page reflects them; note explains plan ceilings |
| TC-G-11 | Settings save | Change cap/concurrency/threshold | Sidebar/deck reflect it; promotions respect it; audit row |
| TC-G-12 | Spend cap | Set cap low, start queued runs | New promotions stop with a clear alert; running work continues; raise cap resumes |
| TC-G-13 | Export JSON | Audit export | Valid JSON with chain + rows; download name |
| TC-G-14 | Workspace export | Settings → Export | JSON with user, plan, settings, integration status |
| TC-G-15 | Sign out | Danger zone | Confirm modal; session cleared |
| TC-G-16 | Stripe webhook signature | POST `/api/billing/webhook` with a wrong `stripe-signature` | `400`; no plan change |
| TC-G-17 | Stripe webhook upgrade | Compute a valid HMAC for `checkout.session.completed`; POST it | `200`; user plan becomes Pro; audit row `billing.upgrade` |

### Platform & polish

| ID | Case | Steps | Expected |
|---|---|---|---|
| TC-P-01 | Theme | Toggle sun/moon | Both themes apply instantly; persists after reload without flash; charts/radar readable |
| TC-P-02 | Command palette | ⌘K / Ctrl+K | Opens; type to filter; arrows/enter navigate; Esc closes; actions work |
| TC-P-03 | Toasts | Trigger success/error | Correct tone, auto-dismiss, no stuck toasts |
| TC-P-04 | Responsive | 1440 / 1024 / 390 | Sidebar collapses, grids stack, tables scroll, CTAs reachable, no horizontal page scroll |
| TC-P-05 | Mobile nav | Menu at 390 | Off-canvas sidebar with scrim; selecting a route closes it |
| TC-P-06 | Reduced motion | Enable OS reduce motion | Radar/sweep/pulse animations stop; transitions near-instant; state readable |
| TC-P-07 | 404 | `/nope` | Branded “Off the scope.” with links; no stack trace |
| TC-P-08 | Unknown agent | `/agents/ag_missing` | 404 page; no crash |
| TC-P-09 | Fonts offline | Disable network after install | App renders with self-hosted fonts; no CDN requests |
| TC-P-10 | PostHog absent | No key | No PostHog network calls; app works |
| TC-P-11 | SSE reconnect | Kill/restart server with page open | Pill shows SYNC then LIVE; data resumes |
| TC-P-12 | Multi-tab | Two tabs | Both receive snapshots; actions in one appear in the other within ~2s |

### Security

| ID | Case | Steps | Expected |
|---|---|---|---|
| TC-SEC-01 | Session forgery | Alter `af_session` cookie | Treated as unauthenticated (HMAC fails) |
| TC-SEC-02 | Expired session | Doctor cookie expiry in a test env | Redirect to login |
| TC-SEC-03 | XSS via agent name | Create agent named `<img src=x onerror=alert(1)>`; view hangar/deck/audit | Rendered as text; no execution (results use escaped rendering) |
| TC-SEC-04 | SQL injection | Search with `' OR 1=1 --` | Treated as literal search; parameterized queries |
| TC-SEC-05 | Locked lesson bypass | Direct URL / API | Server blocks both |
| TC-SEC-06 | Plan tampering | Modify localStorage theme only; no plan in client | Plan comes from DB; cannot self-upgrade client-side |
| TC-SEC-07 | Approval bypass | Start expensive run then try to force status via API | Server ignores unknown fields; run stays pending |
| TC-SEC-08 | Open redirect | `/login?next=//evil.com` | No redirect to external origin (not supported) |
| TC-SEC-09 | Secret exposure | Inspect client bundle and network | No Google/Stripe secrets; only `NEXT_PUBLIC_*` |
| TC-SEC-10 | CSRF | Cross-site POST without same-site cookie | Not authenticated; no mutation |
| TC-SEC-11 | Header injection / huge payload | Post 10MB JSON | Rejected or clamped; no crash |
| TC-SEC-12 | Audit tamper UI | Verify after manual DB edit | Fails visibly |

### Accessibility

| ID | Case | Expected |
|---|---|---|
| TC-A11Y-01 | Keyboard only | Reach every page/action; palette works; focus visible |
| TC-A11Y-02 | Dialog semantics | Modals/drawers have role, label, Escape, focusable close |
| TC-A11Y-03 | Switch semantics | `role=switch`, `aria-checked`, labelled |
| TC-A11Y-04 | Forms | Inputs have labels/aria; errors are announced in toasts |
| TC-A11Y-05 | Contrast | Text readable in both themes; metadata ≥ 3:1 |
| TC-A11Y-06 | Zoom 200% | No clipped content; grids reflow |
| TC-A11Y-07 | Reduced motion | Respected |

---

## 3. Regression checklist (before release)

- [ ] `npm run build` clean.
- [ ] `npm run smoke` passes against a fresh DB.
- [ ] Create agent → save v2 → diff → restore → archive → restore.
- [ ] Run modal → approval gate → approve → kill → rerun.
- [ ] Wind tunnel run completes and appears in the black box.
- [ ] Lesson complete + locked lesson + demo upgrade.
- [ ] Theme toggle and mobile at 390px.
- [ ] Audit verify after all of the above.
- [ ] No console errors on every route.
- [ ] README screenshots still match the UI.

---

## 4. Out of scope / known gaps

- Real provider calls, real Stripe webhooks, real Google OAuth are untested in CI (no keys). Their failure paths are documented.
- No automated browser E2E committed; the smoke suite is HTTP-level. Run `scripts/smoke.mjs` and the manual matrix for release.
- SQLite single-writer: no multi-replica concurrency tests until the Postgres adapter.
- Rate limiting and same-origin assertion are backlog items; tests will land with them.
- Load testing beyond ~8 concurrent simulated runs is not meaningful on the simulator.

---

## 5. How to file a bug

Include: route, run id / agent id, browser, theme, expected vs actual, console message, and the audit/run event context. If it is a gate or spend bug, include the settings (cap/threshold) and the run estimate. The flight recorder is your friend.
