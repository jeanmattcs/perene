\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=17) AS already_applied \gset
\if :already_applied
\echo Migration 017 already applied
\else
-- Initial funding is derived from the position, never supplied by a user.
CREATE FUNCTION public.perene_check_account_opening() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE expected numeric; valid boolean:=false;
BEGIN
 IF NEW.code='HOLDER' AND NEW.asset='UNITS' THEN
  SELECT p.units INTO expected FROM public.position p WHERE p.workspace_id=NEW.workspace_id;
 ELSIF NEW.code='RESERVE' AND NEW.asset='USD_CENTS' THEN
  SELECT p.units::numeric*pv.price_cents INTO expected FROM public.position p JOIN public.price_version pv
   ON pv.workspace_id=p.workspace_id AND pv.position_id=p.id AND pv.version=1 WHERE p.workspace_id=NEW.workspace_id;
 ELSIF (NEW.code='REDEEMED' AND NEW.asset='UNITS') OR (NEW.code='FEES' AND NEW.asset='USD_CENTS') THEN
  expected:=0;
 ELSIF NEW.code LIKE 'BENEFICIARY:%' THEN
  SELECT EXISTS(SELECT 1 FROM public.actor a WHERE a.workspace_id=NEW.workspace_id AND a.role='BENEFICIARY' AND NEW.code='BENEFICIARY:'||a.id::text) INTO valid;
  IF valid THEN expected:=0; END IF;
 ELSIF NEW.code LIKE 'SUPERVISED:%' THEN
  SELECT EXISTS(SELECT 1 FROM public.representation r WHERE r.workspace_id=NEW.workspace_id AND r.representative_id IS NOT NULL AND NEW.code='SUPERVISED:'||r.id::text) INTO valid;
  IF valid THEN expected:=0; END IF;
 END IF;
 IF expected IS NULL OR NEW.opening_balance<>expected OR NEW.balance<>expected THEN
  RAISE EXCEPTION 'Invalid account opening' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER account_opening BEFORE INSERT ON account FOR EACH ROW EXECUTE FUNCTION public.perene_check_account_opening();
CREATE INDEX ledger_account_reconcile ON ledger_entry(workspace_id,code,asset) INCLUDE(delta);
CREATE FUNCTION public.perene_reconcile_account() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE actual bigint; expected numeric;
BEGIN
 SELECT a.balance,a.opening_balance::numeric+COALESCE((SELECT sum(e.delta) FROM public.ledger_entry e
  WHERE e.workspace_id=a.workspace_id AND e.code=a.code AND e.asset=a.asset),0)
 INTO actual,expected FROM public.account a WHERE a.workspace_id=NEW.workspace_id AND a.code=NEW.code AND a.asset=NEW.asset;
 IF NOT FOUND OR actual::numeric<>expected THEN
  RAISE EXCEPTION 'Account balance does not reconcile' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;
-- Deferred because settlement updates balances before writing ledger entries.
CREATE CONSTRAINT TRIGGER zz_reconcile_account AFTER INSERT OR UPDATE ON account
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.perene_reconcile_account();
CREATE CONSTRAINT TRIGGER zz_reconcile_entry AFTER INSERT ON ledger_entry
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.perene_reconcile_account();
INSERT INTO schema_migration(version) VALUES(17);
\endif
COMMIT;
