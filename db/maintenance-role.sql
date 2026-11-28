\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='perene_maintenance') THEN CREATE ROLE perene_maintenance LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; END IF; END $$;
ALTER ROLE perene_maintenance PASSWORD :'maintenance_password';
ALTER ROLE perene_maintenance NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM perene_maintenance;
GRANT CONNECT ON DATABASE perene TO perene_maintenance;
GRANT USAGE ON SCHEMA public TO perene_maintenance;
GRANT EXECUTE ON FUNCTION public.perene_maintain_expired(int,uuid) TO perene_maintenance;
COMMIT;
