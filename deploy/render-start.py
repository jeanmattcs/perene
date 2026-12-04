"""Bootstrap an isolated demo database, then exec the API as a restricted role."""
import os
import re
import subprocess
from pathlib import Path
from urllib.parse import urlsplit, unquote

env = os.environ.copy()
uri = urlsplit(env.pop("PERENE_ADMIN_DATABASE_URL"))
if uri.scheme not in ("postgresql", "postgres") or not uri.hostname or not uri.username or not uri.password or not uri.path:
    raise SystemExit("Invalid managed database configuration")
host, port, db = uri.hostname, uri.port or 5432, unquote(uri.path.lstrip("/"))
if not re.fullmatch(r"[a-zA-Z0-9_.-]+", host) or not re.fullmatch(r"[a-zA-Z0-9_]+", db):
    raise SystemExit("Invalid database host/name")
runtime = env.pop("PERENE_RUNTIME_PASSWORD")
maintenance = env.pop("PERENE_MAINTENANCE_PASSWORD")
for secret in (runtime, maintenance):
    if not re.fullmatch(r"[A-Za-z0-9+/=_-]{32,128}", secret):
        raise SystemExit("Invalid generated database secret")
admin = {**env, "PGHOST": host, "PGPORT": str(port), "PGDATABASE": db,
         "PGUSER": unquote(uri.username), "PGPASSWORD": unquote(uri.password),
         "PGSSLMODE": "require", "PGCONNECT_TIMEOUT": "10",
         "PERENE_RUNTIME_PASSWORD": runtime, "PERENE_MAINTENANCE_PASSWORD": maintenance}
# The session lock spans each migration transaction. 001 has no ledger entry.
# If interrupted after 001 commits, 002 can safely resume on the next boot.
sql = [r"\set ON_ERROR_STOP on", "SELECT pg_advisory_lock(710025001);",
       r"SELECT to_regclass('public.workspace') IS NULL AS needs_initial \gset",
       r"\if :needs_initial", r"\i /migrations/001_registry.sql", r"\endif"]
for path in sorted(Path("/migrations").glob("0*.sql")):
    if path.name.startswith("001_"):
        continue
    sql.append(r"\i " + str(path))
# Render's owner is not a superuser. Preserve every table/column grant; omit
# only explicit redundant superuser-only ALTER attributes, and use actual db.
for role in ("runtime", "maintenance"):
    sql += [r"\getenv " + role + "_password PERENE_" + role.upper() + "_PASSWORD",
            r"SELECT current_database() AS database_name \gset"]
    grant_sql = Path("/migrations/" + role + "-role.sql").read_text()
    grant_sql = re.sub(r"^ALTER ROLE perene_(runtime|maintenance) NOSUPERUSER .*;\n", "", grant_sql, flags=re.M)
    grant_sql = grant_sql.replace("ON DATABASE perene TO", 'ON DATABASE :"database_name" TO')
    sql.append(grant_sql)
# Reject accidental elevated runtime roles or inherited privileges.
sql += ["""DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('perene_runtime','perene_maintenance') AND
 (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls))
 OR EXISTS (SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member
 WHERE r.rolname IN ('perene_runtime','perene_maintenance'))
 THEN RAISE EXCEPTION 'Unexpected application role privileges'; END IF;
 END $$;""", "SELECT pg_advisory_unlock(710025001);"]
# Never print SQL, environment, or connection strings. psql errors can include
# statement context, so capture them and emit only a fixed failure message.
result = subprocess.run(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1"],
                        input="\n".join(sql)+"\n", text=True, env=admin,
                        stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=180)
if result.returncode:
    raise SystemExit("Database bootstrap failed; inspect schema/role privileges in the Render database.")
print("Database schema and restricted application roles ready", flush=True)
# Bounded retention on startup. No privileged credential goes to the API.
maint = {**env, "PGHOST": host, "PGPORT": str(port), "PGDATABASE": db,
         "PGUSER": "perene_maintenance", "PGPASSWORD": maintenance, "PGSSLMODE": "require",
         "PGCONNECT_TIMEOUT": "5", "PGOPTIONS": "-c statement_timeout=15000 -c lock_timeout=2000"}
try:
    cleanup = subprocess.run(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1",
                              "-tAc", "SELECT public.perene_maintain_expired(25,NULL)"],
                             env=maint, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=25)
    if cleanup.returncode:
        print("Retention batch deferred", flush=True)
except subprocess.TimeoutExpired:
    print("Retention batch deferred", flush=True)
env["ConnectionStrings__Perene"] = (
    f"Host={host};Port={port};Database={db};Username=perene_runtime;Password={runtime};"
    "SSL Mode=Require;Maximum Pool Size=8;Timeout=5;Command Timeout=10")
port_http = env.get("PORT", "10000")
if not port_http.isdecimal() or not 1 <= int(port_http) <= 65535:
    raise SystemExit("Invalid HTTP port")
env["ASPNETCORE_URLS"] = "http://0.0.0.0:" + port_http
hostname = env.get("RENDER_EXTERNAL_HOSTNAME", "")
if not re.fullmatch(r"[a-z0-9-]+\.onrender\.com", hostname):
    raise SystemExit("Expected Render HTTPS hostname")
env["AllowedHosts"] = hostname + ";localhost;127.0.0.1"
env["Perene__PublicOrigin"] = "https://" + hostname
env["ASPNETCORE_ENVIRONMENT"] = "Production"
# All bootstrap credentials are removed from the child process environment.
os.execvpe("dotnet", ["dotnet", "Perene.Api.dll"], env)
