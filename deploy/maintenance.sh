#!/bin/sh
set -eu
export PGHOST=db PGUSER=perene_maintenance PGDATABASE=perene
export PGPASSWORD="$(cat /run/secrets/maintenance_password)"
export PGOPTIONS="-c statement_timeout=15000 -c lock_timeout=2000"
# Bounded batch each hour; explicit Compose profile; no administrative secret.
while true; do
 if n="$(psql -X -v ON_ERROR_STOP=1 -tAc 'SELECT public.perene_maintain_expired(25,NULL)')"; then
  printf 'Expired demo workspaces removed: %s\n' "$n"
 else
  echo "Maintenance attempt failed; retry next cycle" >&2
 fi
 sleep 3600
done
