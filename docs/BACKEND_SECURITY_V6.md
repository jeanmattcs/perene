# Backend security V6 — operational boundaries

> Incremento histórico de segurança (schema 018). Os contratos vigentes e riscos residuais estão em [contrato de engenharia](ENGINEERING_CONTRACT.md).

Baseline 832b507; schema 018 remains unchanged. No frontend or business contract changes. This increment covers the simulator's application logging, readiness and context reads.

## ADR A18 — sanitized telemetry instead of framework request logs

The default ASP.NET request-start logs exposed actual paths and query strings. Exception diagnostics can also contain SQL details or caller-controlled data. SafeRequestTelemetry defines a logging allowlist after configuration binding: request telemetry and host lifecycle. It emits the registered route template (not the path), an allowlisted HTTP method, status, elapsed time and server-generated request identifier. Handled exceptions emit type, status and request identifier, not exception objects, messages, stack traces, headers, cookies, bodies or SQL.

Alternative: use default logs and redact strings after formatting. Rejected because redaction rules can miss new exception types or data representations. Trade-off: reduced diagnostic detail, including suppression of general framework warnings; investigate faults locally with controlled synthetic fixtures. This is application logging only, not proof that database, OS, reverse proxy, crash dumps or every future sink are safe. Existing Caddy filtering is retained. No data previously written to local log files was erased or retrospectively sanitized.

The delivery Compose configuration rotates json-file logs at 10 MB with 3 files per container. This is a local retention choice, not an aggregate disk quota or guarantee against all log growth. Rotation is effective when containers are recreated with the new configuration.

## ADR A19 — distinguish liveness from readiness

- GET /livez: process responds, no DB dependency.
- GET /healthz: preserves existing response shape, requires migration marker 018 and workspace SELECT access through the runtime data source. Missing schema or permission returns 503 without exposing database details.
- Query timeout 2 seconds; linked cancellation budget 3 seconds (caller cancellation is preserved). The marker is a compatibility check, not a full proof of schema contents, trigger integrity, all role privileges or external dependencies.
- RequiredSchemaVersion must be bumped with migrations. The test uses a disposable database with a minimal schema to exercise the check without editing existing data.

Alternative: always return 200 if the process is alive, or run every business invariant on every probe. Rejected: the first hides broken dependencies; the second is expensive and unsuitable for a frequent health check.

## ADR A20 — consistent session read and token format

The context GET now authenticates and reads the actor roster within the same RepeatableRead transaction. SessionStore.IsValidToken enforces the exact 64-character lowercase hexadecimal format at both persistence and fair-use boundaries. Requests that already acquired a valid snapshot may still complete after a concurrent role rotation; no retroactive revocation is promised. The demo roster and deliberate role switching are retained for the simulator. This is not production identity isolation.

## Verification

- tests/log_privacy.py: synthetic path, query, header, cookie and malformed payload canaries, position and CSRF values; tests the real application log and asserts route/status/duration are retained.
- tests/readiness.ps1: disposable DB, no migration marker -> 503, marker and access -> 200, missing workspace SELECT -> 503, liveness independent. Drops only the generated DB in finally.
- tests/certify.ps1 includes log_privacy and supplies the log path to each suite.
- Existing security, authorization, privacy, fair-use and architecture regressions remain applicable.

Residual engineering work: a complete role/resource/route matrix and profile read model consolidation; storage budgets beyond request rates and retention; sustained load and public HTTPS; production identity/RLS threat model if the prototype ever handles real data. No claim of an external pentest or public deployment.

## Results (28/11/2026)

- Final Debug build: zero warnings/errors; 32/32 domain/application checks.
- V5 full 38/38 recorded in baseline 832b507; V6 targeted finance/privacy/logging 6/6 (cert-20261128-144100), operational/privacy/authorization 6/6 (cert-20261128-144224); final operational regression 6/6 (cert-20261128-144408). Suites overlap; no full V6 rerun.
- Readiness disposable database: 3/3 scenarios, liveness verified, disposable DB dropped.
- Release API publish reused existing compiled frontend; no frontend source modification. Compose config validated after correcting initial indentation; local lab containers recreated with their existing volumes. TLS/cookie/CSRF/cross-workspace and restart regression passed. First docker inspect template failed on hyphenated option names; JSON inspection confirmed json-file 10m x3 on API, DB, proxy and migrator. Maintenance profile was not started. Proxy failure canary test passed and API recovered.
- No public deploy, no sustained load rerun, no new migrations.
