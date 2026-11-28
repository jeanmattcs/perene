\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=16) AS already_applied \gset
\if :already_applied
\echo Migration 016 already applied
\else
-- Enforce the exact authorized plan on every new order and every appended entry.
-- Historical batches remain readable; no synthetic authorization is backfilled.
CREATE FUNCTION public.perene_check_exact_settlement() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE w uuid:=NEW.workspace_id; oid uuid; bid uuid; dest text; act text; u bigint; gross bigint; fee bigint; net bigint; ord bigint; mismatch boolean;
BEGIN
 IF TG_TABLE_NAME='settlement_order' THEN oid:=NEW.id;
 ELSE SELECT order_id INTO oid FROM public.ledger_batch WHERE workspace_id=w AND id=NEW.batch_id; END IF;
 SELECT o.action,q.units,q.gross_cents,q.fee_cents,q.net_cents,q.ordinal,
        CASE WHEN ap.destination='SUPERVISED' THEN 'SUPERVISED:'||ap.representation_id::text ELSE 'BENEFICIARY:'||cl.beneficiary_id::text END
 INTO act,u,gross,fee,net,ord,dest
 FROM public.settlement_order o JOIN public.quote q ON q.workspace_id=o.workspace_id AND q.id=o.quote_id
 JOIN public.approval ap ON ap.workspace_id=q.workspace_id AND ap.id=q.approval_id
 JOIN public.claim cl ON cl.workspace_id=o.workspace_id AND cl.id=o.claim_id
 WHERE o.workspace_id=w AND o.id=oid;
 IF oid IS NULL OR act IS NULL THEN RAISE EXCEPTION 'Missing settlement reference' USING ERRCODE='23514'; END IF;
 IF ord IS NULL THEN RAISE EXCEPTION 'Legacy settlement is immutable' USING ERRCODE='23514'; END IF;
 SELECT id INTO bid FROM public.ledger_batch WHERE workspace_id=w AND order_id=oid;
 IF bid IS NULL THEN RAISE EXCEPTION 'Settlement has no ledger batch' USING ERRCODE='23514'; END IF;
 WITH expected(code,asset,delta) AS (
  SELECT 'HOLDER'::text,'UNITS'::text,-u
  UNION ALL SELECT CASE WHEN act='PORTABILITY' THEN dest ELSE 'REDEEMED' END,'UNITS',u
  UNION ALL SELECT 'RESERVE','USD_CENTS',-gross WHERE act='REDEMPTION'
  UNION ALL SELECT dest,'USD_CENTS',net WHERE act='REDEMPTION' AND net>0
  UNION ALL SELECT 'FEES','USD_CENTS',fee WHERE act='REDEMPTION' AND fee>0
 ), actual AS (
  SELECT code,asset,delta FROM public.ledger_entry WHERE workspace_id=w AND batch_id=bid
 )
 SELECT EXISTS((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) INTO mismatch;
 IF mismatch OR (act='PORTABILITY' AND gross<>0) OR (act='REDEMPTION' AND gross<=0) THEN
  IF dest LIKE 'SUPERVISED:%' THEN RAISE EXCEPTION 'Invalid supervised destination ledger' USING ERRCODE='23514'; END IF;
  RAISE EXCEPTION 'Invalid direct destination ledger' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER z_exact_order_at_commit AFTER INSERT ON settlement_order DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.perene_check_exact_settlement();
CREATE CONSTRAINT TRIGGER z_exact_entry_at_commit AFTER INSERT ON ledger_entry DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.perene_check_exact_settlement();
INSERT INTO schema_migration(version) VALUES(16);
\endif
COMMIT;
