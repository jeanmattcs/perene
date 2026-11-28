\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=15) AS already_applied \gset
\if :already_applied
\echo Migration 015 already applied
\else
-- Restrict maintenance to expired synthetic workspaces; coordinate with the anchor lease.
CREATE FUNCTION public.perene_maintain_expired(max_count int DEFAULT 25,target uuid DEFAULT NULL)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE candidate uuid; removed int:=0; active boolean;
BEGIN
 IF max_count IS NULL OR max_count<1 OR max_count>100 THEN
  RAISE EXCEPTION 'Batch size must be between 1 and 100' USING ERRCODE='22023';
 END IF;
 FOR candidate IN
  SELECT id FROM public.workspace
  WHERE expires_at<clock_timestamp()-interval '24 hours'
    AND (target IS NULL OR id=target)
  ORDER BY expires_at,id LIMIT max_count FOR UPDATE SKIP LOCKED
 LOOP
  BEGIN
   -- Worker takes outbox row locks; never wait for one while holding workspace.
   PERFORM 1 FROM public.audit_anchor_outbox WHERE workspace_id=candidate
     ORDER BY checkpoint_id FOR UPDATE NOWAIT;
   SELECT EXISTS(SELECT 1 FROM public.audit_anchor_outbox WHERE workspace_id=candidate
      AND lease_until>clock_timestamp()) INTO active;
   IF NOT active THEN
    removed:=removed+public.perene_purge_expired(1,candidate);
   END IF;
  EXCEPTION WHEN lock_not_available THEN
   -- Busy work is retried on a later maintenance cycle.
   NULL;
  END;
 END LOOP;
 RETURN removed;
END $$;
REVOKE ALL ON FUNCTION public.perene_maintain_expired(int,uuid) FROM PUBLIC;
INSERT INTO schema_migration(version) VALUES(15);
\endif
COMMIT;
