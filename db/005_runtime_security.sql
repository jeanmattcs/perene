\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=5) AS already_applied \gset
\if :already_applied
\echo Migration 005 already applied
\else
CREATE FUNCTION public.perene_lock_policy_catalog() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$ BEGIN LOCK TABLE public.policy_version IN SHARE MODE; END; $$;
REVOKE ALL ON FUNCTION public.perene_lock_policy_catalog() FROM PUBLIC;
INSERT INTO schema_migration(version) VALUES(5);
\endif
COMMIT;
