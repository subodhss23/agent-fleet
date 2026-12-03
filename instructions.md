# Instructions — run, test and work on Agent Fleet

Everything you need to go from a cold clone to a working console, run the test suite, understand the code, and fix the usual local problems. For the production server, read [production.md](production.md).

---

## 1. Prerequisites

| Requirement | Version | Why |
|---|---|---|
| Node.js | **≥ 22.5** | Uses the built-in `node:sqlite` driver (no native build) |
| npm | ≥ 10 | Install + scripts |
| OS | macOS / Linux / WSL2 | Anything Node supports; production target is AlmaLinux 9 |
| Browser | Modern Chromium/Firefox/Safari | SSE, `color-mix` for a few tints |

No Postgres, Redis, provider keys, Stripe account or Google project is required for local use.

Check Node:

```bash
node -v    # must be v22.5+ (v22.13 / v24 / v26 all fine)
```

If you use `nvm`: `nvm install 22 && nvm use 22`.

---

## 2. Install and run

```bash
cd agent-fleet
npm install
npm run dev
```

Open **http://localhost:3102**. On the login screen:

- **Continue with Google** — if `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are configured.
- **Enter the demo fleet** — always available; one click, no email.

First request creates and seeds `data/agentfleet.db`. You should see six agents on the radar, live runs, one pending approval, and 2/12 lessons complete.

### What “working” looks like

- Topbar shows `LIVE` (SSE connected) and the sidebar has a pulsing plan card.
- The deck radar sweeps; “Now flying” rows advance elapsed/tokens every ~2s.
- “Run” appears in a loading state? No — first navigation compiles a route in dev, which can take a second or two. Subsequent visits are instant.

### Production build locally

```bash
npm run build
npm run start     # also on :3102
```

In production, the demo auto-login bypass is disabled; configure Google OAuth or your own auth before exposing it. See [production.md](production.md).

---

## 3. Demo walkthrough (5 minutes)

1. **Deck** — watch the radar and running rows. Click a blip to open that agent, or a run to open the black box.
2. **Kill switch** — open a running run (Runs → row) and read the flight recorder. Do not kill yet; just look at the tool calls, durations and failures.
3. **Hangar → Checkout Tester → Studio** — change the mission text, watch the compiled prompt and token count change. Save a version, open Versions, diff against the previous, restore the old one.
4. **Fly** — press Fly, give it a task, watch the estimate and the approval note. Launch; it lands in Runs.
5. **Wind tunnel** — choose an agent, enable “Red-team the data channel”, run it, read the result. It starts immediately even with a full fleet.
6. **Flight school** — open lesson 3 (free), answer the two questions, log it. Open lesson 4 to see the Pro gate.
7. **Approvals** — approve or deny the pending Schema Surgeon run (estimate ~$0.44). Check Audit log afterwards; verify the hash chain.
8. **Budgets → Board report** — open and copy the markdown.
9. **Settings** — change the spend cap or threshold, toggle ambient traffic, switch to the paper (light) theme.
10. **⌘K** — jump anywhere. Press `?` in the topbar to replay the tour.

---

## 4. Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on **3102** with HMR |
| `npm run build` | Production build; fails on syntax/type/route errors |
| `npm run start` | Serve the production build (Next standalone output) on 3102 |
| `npm run reset-db` | Delete `data/agentfleet.db*` (stop the server first) |
| `npm run smoke` | HTTP smoke suite against a running server (`AF_BASE_URL` to override) |
| `npm install` | Dependencies (Next 14, React 18, two variable fonts) |

The smoke test logs in via the demo route, checks all pages/APIs, creates an agent, updates it to v2, restores v1 as v3, duplicates it, starts an approval-gated run, approves it, archives the agent, completes a lesson, updates settings, and verifies the audit chain. It **mutates the demo DB**; run `npm run reset-db` afterwards if you want the pristine seed.

### Manual test matrix

Use [tests.md](tests.md). The short version:

```bash
npm run reset-db && npm run dev     # terminal 1
npm run smoke                       # terminal 2
```

Then spot-check: create/edit/save/diff/restore an agent, start/kill/rerun a run, complete a lesson, hit the Pro gate, verify the audit chain, toggle theme, resize to 390px, and check the browser console for errors on every route.

---

## 5. Environment variables

Copy `.env.example` to `.env.local` (gitignored) and fill only what you need. Local demo works with none.

```ini
AUTH_SECRET=                 # required for real deployments (32+ random bytes)
GOOGLE_CLIENT_ID=            # enables the real Google button
GOOGLE_CLIENT_SECRET=
APP_URL=http://localhost:3102
STRIPE_SECRET_KEY=           # enables real Checkout instead of demo upgrade
STRIPE_PRICE_ID=
STRIPE_WEBHOOK_SECRET=       # verifies /api/billing/webhook and applies the plan
NEXT_PUBLIC_POSTHOG_KEY=     # enables PostHog; no key = no calls
AF_DB_FILE=                  # optional SQLite path override
AF_AUTO_LOGIN_EMAIL=         # dev-only screenshot helper; ignored in production
ALLOW_DEMO_LOGIN=            # 1 = allow demo session even when Google OAuth is configured (public demo only)
```

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Google setup:** create an OAuth 2.0 Client (Web application), add authorized redirect URI `${APP_URL}/api/auth/google/callback`, set the two env vars, restart. The login page will switch from demo to the real Google button.

**Stripe setup:** create a recurring price ($24/mo is the copy; any price works), set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, and a webhook endpoint at `/api/billing/webhook` for `checkout.session.completed`; set `STRIPE_WEBHOOK_SECRET`. The upgrade button creates a Checkout Session and the webhook flips `users.plan` to `pro` (signature-verified, audited). For local testing: `stripe listen --forward-to localhost:3102/api/billing/webhook`, then copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET`. The demo path still works without any Stripe keys.

**PostHog:** set `NEXT_PUBLIC_POSTHOG_KEY` and restart. Events call `capture()` only if `window.posthog` exists.

---

## 6. Database

- File: `data/agentfleet.db` (plus `-wal`, `-shm`). Gitignored. WAL mode.
- Seeded on first request from `lib/db.js`: users, settings, six agents + versions, ~30 runs + events, audit chain, progress, schedules.
- Reset with the server stopped: `npm run reset-db`.
- Inspect with the SQLite CLI if available:

```bash
sqlite3 data/agentfleet.db ".tables"
sqlite3 data/agentfleet.db "select name,status,version from agents;"
sqlite3 data/agentfleet.db "select action,actor,target from audit order by id desc limit 10;"
```

- **One writer only.** Do not run two app processes against the same file. For multi-replica or real retention, migrate to Postgres (schema in `scripts/schema.postgres.sql`; plan in technical_architect.md §8).

---

## 7. Project map

```
app/
  layout.jsx                 root layout, theme boot, metadata
  page.jsx                   → /deck or /login
  login/page.jsx             sign-in
  (app)/layout.jsx           auth gate, engine snapshot, FleetProvider, Shell
  (app)/deck/page.jsx        flight deck
  (app)/agents/page.jsx      hangar
  (app)/agents/new/page.jsx  new Studio (template-aware)
  (app)/agents/[id]/page.jsx Studio for a saved agent
  (app)/runs/page.jsx        black box + drawer + compare
  (app)/analytics/page.jsx   SSR analytics view
  (app)/academy/*            curriculum + lesson reader
  (app)/playground/page.jsx  wind tunnel
  (app)/library/page.jsx     templates/skills/specialists
  (app)/approvals|budgets|audit|settings
  api/*                      see technical_architect.md §6
components/
  providers/FleetProvider    SSE, theme, toasts, palette, tour, modals
  shell/*                    sidebar/topbar, palette, tour, toasts, upgrade
  ui/*                       charts, primitives, controls/icons
  agents/*                   Studio, RunModal
  academy/, ops/, analytics/ feature components
lib/
  engine.js                  simulation + snapshots + commands
  store.js / db.js           persistence
  prompts.js                 compiler/estimator/linter
  curriculum.js              lessons
  constants.js               catalogs/models/templates/plans
  auth.js / billing.js / audit.js / report.js / http.js / format.js
scripts/smoke.mjs            smoke suite
public/screenshots/          docs images
data/                        SQLite (gitignored)
```

**Read order for new engineers:** `app/(app)/layout.jsx` → `components/providers/FleetProvider.client.jsx` → `lib/engine.js` → `lib/store.js` → `lib/prompts.js` → a feature page.

---

## 8. How things work (short version)

- **Every 2s**, the engine advances live runs, emits tool events, finishes runs, promotes queued work (respecting concurrency and the daily cap), scans findings, and broadcasts a snapshot over SSE.
- **Commands** (create, run, kill, approve, settings) go through engine/store functions, write an audit row, persist, and broadcast.
- **Agents are versioned**: every save normalizes the config, increments `version`, writes an `agent_versions` row with a note, and audits it. Restoring writes a new version.
- **Prompt preview is real**: the client and server share `lib/prompts.composeAgent`; the preview cannot drift.
- **Plans** live in `users.plan`; lesson gating is enforced in the API and server page.
- **Theme** is a `data-theme` attribute with localStorage, applied before paint.
- **Simulation disclosure** is intentional; see README.

---

## 9. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `Cannot find module 'node:sqlite'` | Node < 22.5 | Upgrade Node (`nvm use 22`) |
| Port 3102 in use | Another dev server | `lsof -ti:3102 \| xargs kill` (macOS/Linux), or change `-p` in package.json |
| Stuck on the login screen after demo | Hydration race in dev / cookie blocked | Reload once; ensure cookies are allowed on localhost; check the server log for `POST /api/auth/demo 200` |
| `LIVE` shows `SYNC` | SSE disconnected or server restarting | It reconnects every 4s; check the server terminal; reload |
| Data looks stale/odd | Old seeded DB from a schema change | Stop server, `npm run reset-db`, start again |
| Edits appear to revert after save | You are looking at a cached page, or an old server process | Hard reload; check the version tag changed; confirm one dev server only |
| Audit verify fails | Manual DB edits or a seed mismatch | Reset the demo DB; in production investigate the broken row id |
| Google button says not configured | Missing env | Set client ID/secret + `APP_URL`, restart |
| Upgrade does nothing | Stripe keys absent and demo upgrade blocked by a stale tab | Reload; check `/api/billing/upgrade` response; demo upgrades apply instantly |
| Fonts look generic | `@fontsource` not installed | `npm install`; confirm imports in `app/layout.jsx` |
| `MODULE_NOT_FOUND` after pulling | Dependency changed | `rm -rf node_modules package-lock.json && npm install` (last resort) |
| Build fails on a route | Importing a client hook in a server component | Check `'use client'` and server/client boundaries |

Collect diagnostics: browser console, server terminal, `npm run smoke` output, and the affected run/agent id. The flight recorder usually contains the answer.

---

## 10. Working on the app

- **Before changing prompts:** remember `lib/constants.js` is the source of truth for skills/roles; update `prompts.md` at the same time.
- **Before changing a schema:** update `lib/db.js`, `lib/store.js`, and `scripts/schema.postgres.sql`; then reset the demo DB.
- **Before adding a mutation:** go through the engine/store so persistence, SSE and audit stay consistent. Add an error code.
- **Before adding a page:** decide server vs client; use the design tokens; test both themes and 390px.
- **Then run:** `npm run build && npm run dev` + `npm run smoke` + the relevant cases in `tests.md`.
- Keep the simulation honest: if you add a real provider path, label it and keep the simulated one as the default for learners.

---

## 11. Production

Deployment (AlmaLinux 9, Podman, Caddy TLS, volumes, backups, upgrades, SELinux) is a separate, detailed runbook: [production.md](production.md). Read it end to end before touching a real server.
