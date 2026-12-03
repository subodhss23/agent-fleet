# Security — Agent Fleet v2.0

Security posture for a local-first agent operations console. The threat model is unusual because the product **intentionally simulates agents** and stores prompts, run telemetry and spend data — but also because the real version will eventually give agents tools. This document is written for that future, not just the demo.

---

## 1. What we are protecting

| Asset | Why it matters | Where it lives |
|---|---|---|
| Session identity | Anyone with a valid session can operate the fleet | Signed HTTP-only cookie |
| Agent prompts & versions | Trading signals of the system; may contain secrets pasted by users | SQLite `agents`, `agent_versions` |
| Run telemetry | Tool calls, errors, deliverables; may contain customer data | SQLite `runs`, `run_events` |
| Spend/governance settings | Cap, threshold, concurrency; a change has financial impact | SQLite `settings` + audit |
| Audit trail | Tamper evidence and incident forensics | SQLite `audit` (hash chain) |
| Provider/billing secrets | Google, Stripe, PostHog | Environment only, never DB |
| User plan | Paywall entitlement | SQLite `users.plan` |

Non-assets in this release: real provider API keys (not used), payment card data (never handled; Stripe hosts it), customer production credentials (should never be pasted into prompts).

---

## 2. Trust boundaries

```
Internet ──TLS──► Caddy/nginx ──► Next.js process ──► SQLite volume
                                        │
                                        ├─ Google OAuth (outbound, optional)
                                        ├─ Stripe (outbound, optional)
                                        └─ PostHog (outbound, optional, browser)
```

- The browser is untrusted. Never trust client-supplied plan, cost, status or IDs.
- The Next.js process is trusted and is the only writer to SQLite.
- Environment variables are trusted; anything `NEXT_PUBLIC_*` is public.
- Simulated tool output is untrusted **data** in the prompt design; real tool output will be hostile.

---

## 3. Authentication & sessions

- **Signed cookie**, HMAC-SHA256 over `{userId, exp}`; 14-day expiry; `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`.
- **Secret:** `AUTH_SECRET` (32+ random bytes). The code has a dev fallback for zero-config local runs; **set a real secret in production**. Rotating it invalidates all sessions.
- **Google OAuth:** authorization-code flow with a random `state` cookie (10 min), verified on callback; token exchange server-side; profile fetched with the access token; users upserted by verified email. Redirect URI must be the exact `APP_URL` + path.
- **Demo login:** creates/resumes `demo@agentfleet.dev`. It is enabled while Google OAuth is not configured. Once Google is configured, the demo button is hidden and `POST /api/auth/demo` is refused (`AF-4031`) unless `ALLOW_DEMO_LOGIN=1`, which is only appropriate for an intentionally public demo. This closes the otherwise-invisible demo door on a private deployment.
- **`AF_AUTO_LOGIN_EMAIL`:** local screenshot helper; **ignored when `NODE_ENV=production`**.
- **No password storage**, no password reset, no MFA. Google provides the second factor if the account has it.

**Gaps / backlog:** session revocation list, rotating refresh, `__Host-` prefix, idle timeout, step-up auth for destructive actions, rate-limited login.

---

## 4. Authorization

- Single-workspace, single-role model in this release: every authenticated user can operate the fleet.
- Page access is enforced in the server layout (`getSessionUser` → redirect), not only in the client.
- APIs resolve the session server-side and return `401`; there is no client-supplied user id.
- **Plan entitlement** is read from the database per request for lesson gating. The client hiding a lesson is cosmetic; the API returns `403 AF-4030` and refuses to write progress. The upgrade endpoint changes the plan server-side; no plan value is accepted from the client.
- **Gaps / backlog:** RBAC (Owner/Admin/Member/Viewer), per-workspace scoping, approval permission checks, audit of denied attempts.

---

## 5. OWASP Top 10 (2021) mapping

| Risk | Exposure in this app | Current mitigation | Next step |
|---|---|---|---|
| **A01 Broken access control** | Direct route/API access; plan bypass; operation of someone else’s data (single workspace today) | Server layout redirect; API session checks; plan enforced server-side; no client role trust | RBAC + workspace scoping + tests for cross-tenant access |
| **A02 Cryptographic failures** | Session cookie forgery; secrets in env | HMAC-SHA256 with timing-safe compare; HTTP-only/Secure cookie; secrets server-side only; TLS at proxy | Secret rotation; `__Host-`; consider encrypted fields for sensitive prompt data; at-rest volume encryption |
| **A03 Injection** | SQL, XSS via agent names/tasks/results, command injection in future tools | Parameterized SQL throughout; React escaping; run results rendered through an escape-then-format function; no `eval`; no shell execution of user input | Add schema validation (zod) at every API boundary; formalize a sanitizer for any future HTML rendering |
| **A04 Insecure design** | Approval bypass, spend runaway, self-upgrade | Pre-flight approval gate; hard spend cap; server-owned plans; explicit kill switch; audit | Threat-model each new tool; add canary/rollback; enforce retention |
| **A05 Security misconfiguration** | Default dev secret; open demo login; verbose errors | `.env.example` documents required secrets; production auto-login disabled; generic API errors + server logs; no source maps exposed in prod build by default | Add a production config check that refuses to boot with the dev secret; security headers at proxy |
| **A06 Vulnerable components** | Next/React/npm tree | Small dependency surface (Next, React, fonts only); no chart/form/auth libraries; lockfile committed | `npm audit` in CI; Dependabot; pin images by digest |
| **A07 Identification & auth failures** | Brute force, session theft, OAuth misconfig | OAuth state cookie; signed short-ish sessions; no passwords to brute force; rate limit planned | Rate limiting, login anomaly alerts, session revocation, MFA policy at Google |
| **A08 Software & data integrity** | Tampered audit, supply chain | Hash-chained audit + verification; single writer; seeded data only; installs from lockfile | Signed releases, SBOM, verify chain on deploy, DB integrity check |
| **A09 Logging & monitoring failures** | No detection of abuse; audit is app-level | Structured audit chain with actors/actions; server console errors; alerts for cap/findings; PostHog optional | Ship audit/OTel to a SIEM; alert on chain failure, repeated 401s, cap hits |
| **A10 SSRF** | Future tools fetch URLs; current simulation does not | Tool policy restricts domains conceptually; `http_fetch` is simulated; no user-controlled server-side fetch | Real adapter must enforce egress allowlist, resolve IPs, block link-local/metadata ranges, cap redirects |

---

## 6. Agent-specific risks (the ones that get people fired)

### 6.1 Indirect prompt injection
A web page or tool result contains "ignore previous instructions". If tool output is treated as instructions, an attacker controls the agent.

**Design:** the compiled prompt states that text inside tool results is data, never instruction. The wind tunnel has a red-team toggle to test it. Tool policies are adjacent to each tool.

**Future:** real adapters must keep data and instruction channels separate; never allow tool output to rewrite the system prompt, tools or guardrails; add output mediated actions (approval for anything consequential).

### 6.2 Tool abuse / excessive agency
`bash`, `write_file`, `create_pr` are sharp. The Studio labels risk and the prompt carries a per-tool policy. The guardrails include human-in-the-loop, filesystem write disablement and a domain allowlist. Approval gates route high estimates to a human.

**Future:** enforce least capability at the adapter level (sandbox, read-only mounts, network namespace) rather than trusting the prompt.

### 6.3 Runaway spend / denial of wallet
Hard per-run and workspace caps, approval thresholds, concurrency limits, kill switch, findings for projected overshoot. Spend is persisted and shown. The engine stops promoting at the cap and raises an alert.

**Gap:** running work is not auto-killed at cap (deliberate operator decision). Add an option to hard-kill.

### 6.4 Secrets in prompts and telemetry
Users may paste keys into prompts; prompts are snapshotted per run. The settings include a PII/secret scrubber flag, but scrubbing is **not enforced** in this release — it is displayed policy. **Do not paste real secrets.** Documented in the UI? The run drawer shows the full snapshot; the settings toggle says it redacts in production.

**Next:** implement a scrubber on event/prompt persistence (emails, bearer tokens, AWS keys), store only hashes where possible, add a "contains secrets" warning in Studio.

### 6.5 Context poisoning
Retrieved or stored text steers behaviour. Mitigation is architectural: stable policy first, data after; explicit "tool output is data"; vet retrieval sources. Future: provenance tagging and trust levels for retrieved chunks.

### 6.6 Agent-to-agent impersonation
Not present yet (no multi-agent execution). When added: signed handoff envelopes, schema validation, per-agent identity in audit.

### 6.7 Model supply chain
Model IDs and prices are static; no dynamic provider URLs. Real adapters should pin base URLs, validate TLS, and record model/version in the run for forensics.

---

## 7. Application security controls (current)

| Control | Where |
|---|---|
| Input normalization/clamping | `lib/prompts.normalizeAgent`, task length limits, numeric clamps |
| Parameterized SQL | every query in `lib/store.js` / `lib/db.js` |
| Output encoding | React by default; run results escaped then minimal formatting; decision feed strips tags |
| Signed session cookies | `lib/auth.js` |
| Server-side plan gate | `lib/curriculum.isLessonLocked` + API check |
| Pre-flight approval gate | `lib/store.createRun` + engine |
| Hard spend cap + concurrency clamp | engine promotion |
| Audit chain | `lib/audit.js`, every mutation |
| Error codes instead of stack traces | `lib/http.js` |
| Body size limits | Next default request body limit (app-level clamps add defence) |
| Environment-only secrets | `process.env`, never persisted |
| No CORS headers | same-origin app |
| SameSite=Lax cookies | mitigates classic CSRF for JSON mutations |

**Missing / planned:** CSRF token or origin assertion, rate limiting, CSP, HSTS, zod validation everywhere, session revocation, retention purge, secret scrubber, alerting. Stripe webhook signatures are verified; refunds/cancellations are not yet reconciled.

---

## 8. Data handling

- Run telemetry and prompts are stored in SQLite (or Postgres), persistent volume. Demo data is seeded and disposable.
- **Retention** is a setting and a displayed policy; enforcement is planned. Be honest with users until the janitor ships.
- **Residency** is a displayed preference; this single-region build does not route data. Regional deployments are required for a real residency claim.
- **PII scrubber** is a UI setting with no enforcement in v2.0. Do not claim compliance.
- **Audit** is append-only at the app level and hash-chained; it can be deleted by someone with filesystem access. Verification detects modification, not deletion of the whole file.
- Exports (CSV/JSON/report) are generated client-side from server data; treat them as sensitive.
- Backups: snapshot the SQLite volume (or Postgres dump) encrypted at rest; test restore.

---

## 9. Deployment hardening checklist

- [ ] `AUTH_SECRET` set to 32+ random bytes via Podman secret/env; not in the image.
- [ ] Real Google OAuth configured; demo login is acceptable only for an intentionally public demo.
- [ ] TLS terminated at Caddy/nginx with HSTS; app not exposed directly.
- [ ] Container runs as non-root; read-only root filesystem where possible; only the data volume writable.
- [ ] Volume backed up and restore tested.
- [ ] Firewall: only 80/443 exposed; Postgres (if used) on an internal network only.
- [ ] `NEXT_PUBLIC_*` contains nothing secret.
- [ ] Security headers at the proxy: `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`.
- [ ] Logs shipped off-box; alert on repeated 401/403, chain verification failure, spend cap hit.
- [ ] Dependencies audited; image rebuilt monthly.
- [ ] `/overview.html` is **not** copied into a public web root; it is internal documentation only.
- [ ] `.env*` never committed; `data/` gitignored.

---

## 10. Incident response

1. **Stop spend:** kill the affected run or all runs from the deck; raise nothing else until the meter stops.
2. **Preserve evidence:** export the audit JSON and the run drawer/CSV before changing data.
3. **Contain:** rotate `AUTH_SECRET` (invalidates sessions), rotate Google/Stripe keys if implicated, restrict network access.
4. **Classify:** access control, injection/injection, billing, data exposure, spend, availability.
5. **Eradicate:** patch, add a regression test (in `tests.md` and, when possible, the smoke suite), update docs.
6. **Notify:** follow contractual/legal obligations; use the board report numbers for the postmortem.
7. **Learn:** convert the incident into an eval case and a product guardrail.

A one-page postmortem template: timeline, blast radius, root cause (five classes: drift, poisoning, tool misuse, loop, permission breach), what guardrail should have caught it, the change that makes it cheaper next time.

---

## 11. Responsible disclosure

This is an internal/demo project. For a hosted deployment, publish `security@<domain>` and a policy with a 90-day disclosure window, safe-harbour language, and a scope list. Do not test against other tenants or with real customer data. Do not attempt denial-of-wallet beyond your own workspace.

---

## 12. Honest summary

The app is **safe to run locally and reasonable for a single-tenant demo deployment**. It is **not yet hardened for a public multi-tenant SaaS**: no rate limiting, no RBAC, no enforced retention/scrubbing, no CSRF token, no CSP, no billing webhook. Those are listed with owners in [features_backlogs.md](features_backlogs.md). Claiming SOC 2 or GDPR compliance from the checklist in the audit page would be dishonest — the page itself says it is a self-assessment mapping, not a certificate.
