\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=14) AS already_applied \gset
\if :already_applied
\echo Migration 014 already applied
\else
-- Narrow projection. No nonce, facts, publisher, lease, errors or write access.
CREATE VIEW public.audit_anchor_summary WITH (security_barrier=true) AS
 SELECT c.workspace_id,c.seq,c.network,o.status,c.created_at
 FROM public.audit_checkpoint c JOIN public.audit_anchor_outbox o
 ON o.workspace_id=c.workspace_id AND o.checkpoint_id=c.id;
INSERT INTO schema_migration(version) VALUES(14);
\endif
COMMIT;
