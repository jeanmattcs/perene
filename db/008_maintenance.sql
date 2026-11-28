\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=8) AS already_applied \gset
\if :already_applied
\echo Migration 008 already applied
\else
CREATE FUNCTION public.perene_check_order() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.settlement_order WHERE workspace_id=NEW.workspace_id AND id=NEW.id) AND NOT EXISTS(SELECT 1 FROM public.ledger_batch WHERE workspace_id=NEW.workspace_id AND order_id=NEW.id) THEN RAISE EXCEPTION 'Settlement has no ledger batch' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER check_order_at_commit AFTER INSERT ON settlement_order DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.perene_check_order();
CREATE FUNCTION public.perene_purge_expired(max_count int DEFAULT 25,target uuid DEFAULT NULL) RETURNS int LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE ids uuid[]; n int;
BEGIN
 IF max_count<1 OR max_count>100 THEN RAISE EXCEPTION 'Batch size must be between 1 and 100'; END IF;
 SELECT array_agg(id) INTO ids FROM (SELECT id FROM public.workspace WHERE expires_at<clock_timestamp()-interval '24 hours' AND (target IS NULL OR id=target) ORDER BY expires_at,id LIMIT max_count FOR UPDATE SKIP LOCKED) expired;
 IF ids IS NULL THEN RETURN 0; END IF;
 DELETE FROM public.demo_session WHERE workspace_id=ANY(ids);
 DELETE FROM public.ledger_entry WHERE workspace_id=ANY(ids);
 DELETE FROM public.ledger_batch WHERE workspace_id=ANY(ids);
 DELETE FROM public.settlement_order WHERE workspace_id=ANY(ids);
 DELETE FROM public.quote WHERE workspace_id=ANY(ids);
 DELETE FROM public.approval WHERE workspace_id=ANY(ids);
 DELETE FROM public.contest_window WHERE workspace_id=ANY(ids);
 DELETE FROM public.dispute WHERE workspace_id=ANY(ids);
 DELETE FROM public.opinion WHERE workspace_id=ANY(ids);
 DELETE FROM public.attestation WHERE workspace_id=ANY(ids);
 DELETE FROM public.evidence WHERE workspace_id=ANY(ids);
 DELETE FROM public.invitation WHERE workspace_id=ANY(ids);
 DELETE FROM public.claim WHERE workspace_id=ANY(ids);
 DELETE FROM public.succession_case WHERE workspace_id=ANY(ids);
 DELETE FROM public.allocation WHERE workspace_id=ANY(ids);
 DELETE FROM public.guardian_member WHERE workspace_id=ANY(ids);
 DELETE FROM public.instruction WHERE workspace_id=ANY(ids);
 DELETE FROM public.audit_event WHERE workspace_id=ANY(ids);
 DELETE FROM public.account WHERE workspace_id=ANY(ids);
 DELETE FROM public.price_version WHERE workspace_id=ANY(ids);
 DELETE FROM public.position WHERE workspace_id=ANY(ids);
 DELETE FROM public.actor WHERE workspace_id=ANY(ids);
 DELETE FROM public.workspace WHERE id=ANY(ids);
 GET DIAGNOSTICS n=ROW_COUNT;RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.perene_purge_expired(int,uuid) FROM PUBLIC;
INSERT INTO schema_migration(version) VALUES(8);
\endif
COMMIT;
