\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=7) AS already_applied \gset
\if :already_applied
\echo Migration 007 already applied
\else
INSERT INTO account(workspace_id,code,asset,opening_balance,balance)
SELECT p.workspace_id,x.code,x.asset,x.amount,x.amount FROM position p CROSS JOIN LATERAL (VALUES('HOLDER','UNITS',p.units),('RESERVE','USD_CENTS',p.units*p.price_cents),('REDEEMED','UNITS',0::bigint),('FEES','USD_CENTS',0::bigint)) x(code,asset,amount)
WHERE NOT EXISTS(SELECT 1 FROM settlement_order s WHERE s.workspace_id=p.workspace_id)
ON CONFLICT DO NOTHING;
INSERT INTO schema_migration(version) VALUES(7);
\endif
COMMIT;
