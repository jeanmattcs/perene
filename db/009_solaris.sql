\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=9) AS already_applied \gset
\if :already_applied
\echo Migration 009 already applied
\else
INSERT INTO policy_version(code,version,effective_from,config_json) VALUES('SOL',1,'2026-01-01','{"code":"SOL","version":1,"effectiveFrom":"2026-01-01","requiredEvidence":["RESIDENCE"],"minorMode":"deny","directReceiptAllowed":false,"contestDays":30,"allowedActions":[],"ruleRefs":["SOL-1.1"]}');
INSERT INTO schema_migration(version) VALUES(9);
\endif
COMMIT;
