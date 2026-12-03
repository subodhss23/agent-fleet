# Production Deployment — AlmaLinux 9 + Podman

This runbook takes Agent Fleet from a tested local build to a TLS-protected, restart-safe single-node deployment on AlmaLinux 9 using Podman, a persistent data volume, Caddy for TLS, systemd for supervision, and a documented Postgres path for when you outgrow one writer.

> **Read this first.** The v2.0 app persists to **SQLite** (`node:sqlite`, WAL) and is designed for **one app process**. The deployment below is a supported single-node topology. Postgres is the target for multiple replicas and is documented in §10 with an explicit note: the adapter is not wired in this release. Do not run multiple containers against the same SQLite volume.

---

## 1. Topology

```
                 internet :443
                      │
                 ┌────▼─────┐
                 │  Caddy   │  automatic TLS, security headers, reverse proxy
                 └────┬─────┘
                      │ 127.0.0.1:3102
              ┌───────▼────────┐
              │  agentfleet    │  rootless Podman container, non-root user
              │  Next.js       │  read-only root, tmpfs /tmp
              └───────┬────────┘
                      │ /app/data
              ┌───────▼────────┐
              │ agentfleet-data│  Podman named volume (agentfleet.db + WAL)
              └────────────────┘
```

Optional later: a Postgres 16 container on an internal network, with the app's store adapter switched to `lib/store.pg.js`.

Assumptions: AlmaLinux 9 minimal, a non-root sudo user, a domain (example: `fleet.example.com`), ports 80/443 open, and outbound HTTPS for builds and optional Google/Stripe.

---

## 2. Prepare the host

```bash
sudo dnf update -y
sudo dnf install -y podman git tar curl policycoreutils-python-utils firewalld
sudo systemctl enable --now firewalld
sudo systemctl enable --now podman.socket   # only if you use the docker API; optional

# Firewall: web only
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload

# A dedicated service user (rootless podman)
sudo useradd -m -s /bin/bash fleet
sudo loginctl enable-linger fleet
sudo passwd -l fleet   # login via sudo su - fleet when needed
```

Check Podman:

```bash
podman --version     # 4.4+ on AlmaLinux 9
```

---

## 3. Get the code and build the image

```bash
sudo su - fleet
git clone <your-repo-url> ~/agent-fleet
cd ~/agent-fleet
git checkout <release-tag>          # tag every deploy

podman build -t localhost/agentfleet:2.0.0 .
podman images | grep agentfleet
```

The `Containerfile` uses a three-stage build (`node:24-alpine`), produces Next.js standalone output, runs as UID 1001, exposes 3102, declares `/app/data` as a volume and includes a healthcheck against `/api/health`.

> Node 24 is used in the image because `node:sqlite` is stable and unflagged there. The app requires Node ≥ 22.5; Node 24+ is recommended everywhere.

---

## 4. Secrets and configuration

Never bake secrets into the image or commit them. Create an environment directory readable only by the service user:

```bash
mkdir -p ~/.config/agentfleet
chmod 700 ~/.config/agentfleet
cat > ~/.config/agentfleet/agentfleet.env <<'ENV'
NODE_ENV=production
AUTH_SECRET=REPLACE_WITH_64_HEX_CHARS
APP_URL=https://fleet.example.com

# Google OAuth (recommended for a real deployment)
GOOGLE_CLIENT_ID=REPLACE
GOOGLE_CLIENT_SECRET=REPLACE

# Stripe (optional until the webhook lands; see §11)
STRIPE_SECRET_KEY=
STRIPE_PRICE_ID=
STRIPE_WEBHOOK_SECRET=

# PostHog (optional)
NEXT_PUBLIC_POSTHOG_KEY=

# Persistence (defaults to /app/data/agentfleet.db)
AF_DB_FILE=/app/data/agentfleet.db

# Leave unset for a private deployment: once Google OAuth is configured,
# POST /api/auth/demo is refused. Set to 1 only for an intentionally public demo.
ALLOW_DEMO_LOGIN=
ENV
chmod 600 ~/.config/agentfleet/agentfleet.env
```

Generate the secret:

```bash
openssl rand -hex 32
```

Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client (Web) → authorized redirect URI:

```
https://fleet.example.com/api/auth/google/callback
```

Stripe: create a recurring price, add a webhook endpoint `https://fleet.example.com/api/billing/webhook` for `checkout.session.completed`, and put its signing secret in `STRIPE_WEBHOOK_SECRET`. Test locally with `stripe listen --forward-to localhost:3102/api/billing/webhook`.

If `APP_URL` is wrong, the OAuth callback fails. Restart the container after changing env.

**Production demo login:** the one-click demo button appears when Google is not configured. If you want the public demo experience, give it a hostname you control and treat it as a demo. If this is a private workspace, configure Google and do not expose the login page without it.

---

## 5. Data volume

```bash
podman volume create agentfleet-data
podman volume inspect agentfleet-data --format '{{ .Mountpoint }}'
```

Ownership inside the container is UID 1001 (`nextjs`). Rootless Podman maps it to a subuid on the host; do not `chown` the host path blindly. Let the app create `/app/data/agentfleet.db` on first run. On SELinux, the `:Z` label on the volume mount (see Quadlet) is required for rootless Podman access.

---

## 6. Run it

### Option A — Quadlet (recommended, Podman 4.4+)

Copy `deploy/agentfleet.container` to the user systemd directory:

```bash
mkdir -p ~/.config/containers/systemd
cp ~/agent-fleet/deploy/agentfleet.container ~/.config/containers/systemd/
# Edit: image tag, EnvironmentFile path if needed
systemctl --user daemon-reload
systemctl --user start agentfleet
systemctl --user status agentfleet
podman logs -f agentfleet
```

The unit sets `ReadOnly=true`, mounts the data volume read-write, maps the port to `127.0.0.1` only (Caddy is the public door), and restarts always.

### Option B — manual `podman run` + generated systemd unit

```bash
podman run -d --name agentfleet \
  --restart=always \
  --read-only \
  --tmpfs /tmp:rw,size=64m \
  -p 127.0.0.1:3102:3102 \
  -v agentfleet-data:/app/data:Z \
  --env-file ~/.config/agentfleet/agentfleet.env \
  --health-cmd 'wget -qO- http://127.0.0.1:3102/api/health >/dev/null' \
  --health-interval 30s --health-retries 3 --health-start-period 20s \
  localhost/agentfleet:2.0.0

curl -fsS http://127.0.0.1:3102/api/health
```

Generate a unit so it survives reboot:

```bash
cd ~
podman generate systemd --new --name agentfleet --files --restart-policy=always
mkdir -p ~/.config/systemd/user
mv container-agentfleet.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now container-agentfleet
```

---

## 7. Caddy (TLS + headers + SSE-safe proxy)

```bash
sudo dnf install -y caddy
sudo cp ~/agent-fleet/deploy/Caddyfile /etc/caddy/Caddyfile
sudo sed -i 's/fleet.example.com/YOUR_DOMAIN/' /etc/caddy/Caddyfile
sudo sed -i 's/ops@example.com/YOUR_EMAIL/' /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
sudo systemctl status caddy
```

Notes:
- Automatic HTTPS requires ports 80/443 reachable and DNS pointing at the host.
- `flush_interval -1` disables buffering so SSE frames arrive live.
- The CSP is a conservative starting point. If you add third-party scripts or inline code, extend `script-src` / `connect-src` deliberately; do not remove the header.
- If you prefer nginx, set `proxy_buffering off; proxy_read_timeout 3600s;` for `/api/stream` and add the same security headers.

Test:

```bash
curl -I https://fleet.example.com
curl -fsS https://fleet.example.com/api/health
```

---

## 8. First-run verification

1. Open `https://YOUR_DOMAIN` → login.
2. Sign in with Google (or the demo button if intentionally public).
3. Confirm the deck shows `LIVE` and the radar sweeps.
4. Create an agent, save a version, start a run, watch it finish.
5. Settings → set `AUTH_SECRET`-sensitive? No — check integrations show `connected` for Google/Stripe/PostHog according to what you configured.
6. Audit → Verify chain. Should be intact.
7. Confirm `/overview.html` is **not** reachable on the public domain (it is not in `public/`; never copy it there).
8. Check the container health: `podman inspect --format '{{.State.Health.Status}}' agentfleet`.

---

## 9. Operations

### Logs

```bash
podman logs --tail 200 agentfleet
journalctl --user -u agentfleet -f          # Quadlet
journalctl -u caddy -f
```

Application audit lives inside the DB; operational logs are the container/system logs. Ship them off-box (rsyslog/Vector/Loki) for production.

### Backups

SQLite needs a consistent snapshot. The included script stops the container briefly, exports the volume, and restarts:

```bash
sudo mkdir -p /var/backups/agentfleet
sudo chown fleet:fleet /var/backups/agentfleet
~/agent-fleet/deploy/backup.sh /var/backups/agentfleet
```

Schedule it nightly and keep 14 days:

```bash
crontab -e
# 15 3 * * * /home/fleet/agent-fleet/deploy/backup.sh /var/backups/agentfleet >> /home/fleet/backup.log 2>&1
```

Test a restore at least once per quarter:

```bash
podman stop agentfleet
podman volume rm agentfleet-data
podman volume create agentfleet-data
podman volume import agentfleet-data /var/backups/agentfleet/agentfleet-YYYYMMDDTHHMMSSZ.tar
podman start agentfleet
curl -fsS http://127.0.0.1:3102/api/health
```

(Downtime is seconds; schedule it. For Postgres, use `pg_dump -Fc` and `pg_restore` with no downtime.)

### Upgrades

```bash
cd ~/agent-fleet
git fetch --tags && git checkout v2.0.1
podman build -t localhost/agentfleet:2.0.1 .
# test on an alternate port with a copy of the DB if the schema changed
podman stop agentfleet
podman rename agentfleet agentfleet-old
podman run ... localhost/agentfleet:2.0.1      # or update the Quadlet image + restart
systemctl --user restart agentfleet
curl -fsS http://127.0.0.1:3102/api/health
```

Keep the previous image tag and volume backup until the new version has served traffic for a day. Rollback = start the old tag against the same volume (if the schema did not change).

### Updates and security

- Rebuild monthly (or on Node/base image CVEs): `podman build --pull -t localhost/agentfleet:NEW .`
- Keep the image tagged by app version; never deploy `latest` blind.
- Check `npm audit` before building; the dependency surface is small (Next, React, fonts).
- Rotate `AUTH_SECRET` to invalidate all sessions (users re-authenticate).
- Rotate Google/Stripe keys in the provider console, then update the env file and restart.

### Monitoring basics

- `/api/health` every 30s (the container healthcheck already does this; alert if unhealthy).
- Disk space on the volume; SQLite WAL can grow under long-running writes until checkpoint.
- Spend cap hit, audit chain verify failure, repeated 401/403 — alert on these.
- Run a weekly `GET /api/audit/verify` with an authenticated session or from the UI.

---

## 10. Postgres (target for multi-replica; not wired in v2.0)

The JSON/timestamp schema maps to Postgres cleanly and `scripts/schema.postgres.sql` is included. **This release's store is SQLite-only.** To use Postgres you must implement `lib/store.pg.js` and convert the sync store calls to async (see [technical_architect.md](technical_architect.md) §8). Until then, setting `DATABASE_URL` has no effect.

When the adapter lands, the infrastructure is:

```bash
# Dedicated network + database container (data on its own volume)
podman network create fleet-net
podman volume create fleet-pgdata
podman run -d --name fleet-pg --network fleet-net \
  --restart=always \
  -e POSTGRES_DB=agentfleet \
  -e POSTGRES_USER=agentfleet \
  -e POSTGRES_PASSWORD="$(openssl rand -hex 24)" \
  -v fleet-pgdata:/var/lib/postgresql/data:Z \
  docker.io/library/postgres:16-alpine

# Create schema (from the host, using psql inside the container)
podman exec -i fleet-pg psql -U agentfleet -d agentfleet < ~/agent-fleet/scripts/schema.postgres.sql

# App env
DATABASE_URL=postgresql://agentfleet:PASSWORD@fleet-pg:5432/agentfleet
```

Then:
- Attach the app container to `fleet-net` and connect by service name.
- Run **two** app replicas behind Caddy with sticky-free stateless sessions (the cookie is stateless; the engine becomes a worker).
- Move promotion/finish logic into a single worker or take a Postgres advisory lock so two replicas cannot start the same run.
- Add migrations (`node-pg-migrate`, Drizzle, or plain SQL files) and a pre-deploy step.
- Back up with `pg_dump -Fc` (consistent, no downtime) and test restore.
- Pin `postgres:16-alpine` by digest in regulated environments.

Trade-off: SQLite is one file, zero services, perfect for this demo and single-node deployments. Postgres is the correct answer the moment you need replicas, retention jobs or multi-tenant scoping.

---

## 11. Known production gaps (be explicit with stakeholders)

| Gap | Impact | Mitigation / plan |
|---|---|---|
| Stripe webhook needs configuration | A real Checkout does not persist the plan without `STRIPE_WEBHOOK_SECRET` | Configure the Stripe webhook endpoint `/api/billing/webhook` and set the secret; the handler verifies signatures and audits the upgrade |
| No rate limiting / CSRF token | Scripted abuse of mutation APIs | Put limits at Caddy (`rate_limit` plugin or nginx `limit_req`); add app-level limits |
| Retention displayed, not enforced | Data lives longer than the policy says | Scheduled janitor (V2.1); until then reduce retention in the UI copy or manage manually |
| PII scrubber toggle not enforced | Secrets pasted into prompts persist in snapshots | Do not paste secrets; add scrubber before storing (V2.1) |
| Single writer SQLite | No horizontal scaling; brief writes block | Single replica; migrate to Postgres |
| Demo login available without OAuth | Anyone can enter if you expose it | Configure Google OAuth for private deployments. With OAuth configured, `/api/auth/demo` is refused unless `ALLOW_DEMO_LOGIN=1` |
| No RBAC | Every user can approve/kill/change settings | Single-operator deployment; RBAC in backlog |

Do not claim SOC 2 / GDPR compliance from the in-app checklist. It is a self-assessment mapping.

---

## 12. Troubleshooting

| Symptom | Check | Fix |
|---|---|---|
| 502 from Caddy | `podman ps`, `podman logs agentfleet`, `curl 127.0.0.1:3102/api/health` | Container down/crashed; inspect logs, restart |
| Container restarts in a loop | `podman logs`, volume permissions | SELinux/volume ownership; ensure `:Z` and UID 1001 can write `/app/data` |
| SSE updates frozen | Caddy buffering or proxy timeout | Keep `flush_interval -1`; nginx needs `proxy_buffering off` |
| Login redirect error | `APP_URL`, Google redirect URI, cookies over HTTPS | Fix env, restart, clear cookies |
| 500 on first request | Volume not writable | Recreate volume, check `podman volume inspect` |
| Database locked | Two writers or stale WAL | Ensure one container; restart; restore from backup if corrupt |
| `node:sqlite` missing | Old image base | Rebuild on `node:24-alpine` |
| Healthcheck unhealthy | `/api/health` 200? port mapping? | Check container network and `PORT`/`HOSTNAME` |
| Audit verify fails | Manual DB edits or disk corruption | Restore backup; investigate the broken row id |
| Disk full | `df -h`, volume size | Prune images (`podman system prune`), rotate logs, expand volume |

---

## 13. Go-live checklist

- [ ] DNS → host; ports 80/443 open; Caddy certificate issued.
- [ ] `AUTH_SECRET` is 32+ random bytes; env file mode 0600.
- [ ] Google OAuth configured (or the deployment is intentionally a public demo).
- [ ] Image built from a tagged commit; version tag recorded.
- [ ] Container runs as non-root with read-only root; volume mounted with `:Z`.
- [ ] Health endpoint green; container restart policy verified (`podman restart` test).
- [ ] Nightly backup scheduled and **restore tested**.
- [ ] Caddy security headers present (`curl -I`).
- [ ] `/overview.html` not publicly served.
- [ ] Audit chain verifies; spend cap and approval threshold set intentionally.
- [ ] Monitoring/alerts for health, disk, 5xx, cap hits.
- [ ] Known production gaps in §11 acknowledged by the owner.
- [ ] Rollback image and DB backup available.

Deploy it like you would want someone to deploy the thing that watches your agents.
