#!/usr/bin/env bash
# Stop-free-ish SQLite backup for the single-node deployment.
# Usage: ./backup.sh /var/backups/agentfleet
set -euo pipefail

DEST="${1:-/var/backups/agentfleet}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$DEST"

# Prefer a deliberate 5-second pause so WAL is consistent, then tar the volume.
podman stop agentfleet >/dev/null
podman volume export agentfleet-data -o "$DEST/agentfleet-$STAMP.tar"
podman start agentfleet >/dev/null

# Keep 14 days.
find "$DEST" -name 'agentfleet-*.tar' -mtime +14 -delete
echo "backup written: $DEST/agentfleet-$STAMP.tar"

# Postgres alternative:
# pg_dump "$DATABASE_URL" -Fc -f "$DEST/agentfleet-$STAMP.dump"
