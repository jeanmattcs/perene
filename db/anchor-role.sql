\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='perene_anchor') THEN CREATE ROLE perene_anchor LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; END IF; END $$;
ALTER ROLE perene_anchor PASSWORD :'anchor_password';
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM perene_anchor;
GRANT CONNECT ON DATABASE perene TO perene_anchor;
GRANT USAGE ON SCHEMA public TO perene_anchor;
GRANT SELECT ON audit_event,audit_checkpoint,audit_anchor_outbox TO perene_anchor;
GRANT INSERT ON audit_checkpoint,audit_anchor_outbox TO perene_anchor;
GRANT UPDATE(status,attempts,next_attempt_at,lease_token,lease_until,tx_hash,block_hash,block_number,last_error) ON audit_anchor_outbox TO perene_anchor;
GRANT EXECUTE ON FUNCTION public.perene_anchor_lock_workspace(uuid) TO perene_anchor;
COMMIT;
