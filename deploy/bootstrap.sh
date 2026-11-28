#!/bin/sh
set -eu
# Run as a one-shot migrator, not in the API. Secret files are never logged.
export PGPASSWORD="$(cat /run/secrets/admin_password)"
export PGHOST=db PGUSER=perene_dev PGDATABASE=perene
for file in /migrations/0*.sql; do
  case "$file" in */001_*) continue;; esac
  psql -X -v ON_ERROR_STOP=1 -f "$file" >/dev/null
done
runtime_password="$(cat /run/secrets/runtime_password)"
case "$runtime_password" in *[!a-f0-9]*|'') exit 1;; esac
test "${#runtime_password}" -eq 64
# Pass through stdin, never a command-line password or environment dump.
{ printf "\\set runtime_password '%s'\n" "$runtime_password"; cat /migrations/runtime-role.sql; } | psql -X -v ON_ERROR_STOP=1 >/dev/null
maintenance_password="$(cat /run/secrets/maintenance_password)"
case "$maintenance_password" in *[!a-f0-9]*|'') exit 1;; esac
test "${#maintenance_password}" -eq 64
{ printf "\\set maintenance_password '%s'\n" "$maintenance_password"; cat /migrations/maintenance-role.sql; } | psql -X -v ON_ERROR_STOP=1 >/dev/null
unset maintenance_password runtime_password PGPASSWORD
echo "Schema and runtime grants ready"
