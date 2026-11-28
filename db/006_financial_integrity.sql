\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=6) AS already_applied \gset
\if :already_applied
\echo Migration 006 already applied
\else
CREATE TABLE product_terms(code text NOT NULL,version int NOT NULL CHECK(version>0),lock_days int NOT NULL CHECK(lock_days>=0),penalty_bps int NOT NULL CHECK(penalty_bps BETWEEN 0 AND 10000),currency text NOT NULL CHECK(currency='USD'),PRIMARY KEY(code,version));
INSERT INTO product_terms VALUES('DEMO',1,180,500,'USD');
ALTER TABLE position ADD COLUMN terms_code text NOT NULL DEFAULT 'DEMO', ADD COLUMN terms_version int NOT NULL DEFAULT 1, ADD COLUMN acquired_on date NOT NULL DEFAULT DATE '2026-08-30';
ALTER TABLE position ADD FOREIGN KEY(terms_code,terms_version) REFERENCES product_terms(code,version);
CREATE TABLE price_version(workspace_id uuid NOT NULL,position_id uuid NOT NULL,version bigint NOT NULL CHECK(version>0),price_cents bigint NOT NULL CHECK(price_cents>0),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(workspace_id,position_id,version),FOREIGN KEY(workspace_id,position_id) REFERENCES position(workspace_id,id));
INSERT INTO price_version(workspace_id,position_id,version,price_cents) SELECT workspace_id,id,1,price_cents FROM position;
CREATE FUNCTION public.record_perene_price() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_OP='INSERT' OR NEW.price_cents IS DISTINCT FROM OLD.price_cents THEN
  INSERT INTO public.price_version(workspace_id,position_id,version,price_cents) SELECT NEW.workspace_id,NEW.id,COALESCE(max(version),0)+1,NEW.price_cents FROM public.price_version WHERE workspace_id=NEW.workspace_id AND position_id=NEW.id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.record_perene_price() FROM PUBLIC;
CREATE TRIGGER position_price_history AFTER INSERT OR UPDATE OF price_cents ON position FOR EACH ROW EXECUTE FUNCTION public.record_perene_price();
ALTER TABLE quote ADD COLUMN position_id uuid,ADD COLUMN price_version bigint,ADD COLUMN terms_code text,ADD COLUMN terms_version int;
ALTER TABLE quote ADD FOREIGN KEY(workspace_id,position_id,price_version) REFERENCES price_version(workspace_id,position_id,version), ADD FOREIGN KEY(terms_code,terms_version) REFERENCES product_terms(code,version);
ALTER TABLE quote ADD CHECK((position_id IS NULL AND price_version IS NULL AND terms_code IS NULL AND terms_version IS NULL) OR (position_id IS NOT NULL AND price_version IS NOT NULL AND terms_code IS NOT NULL AND terms_version IS NOT NULL));
-- Historical quotes remain unchanged; unexecuted legacy quotes must be reissued.
CREATE FUNCTION public.perene_check_batch() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE w uuid; b uuid;
BEGIN
 w:=NEW.workspace_id;
 IF TG_TABLE_NAME='ledger_batch' THEN b:=NEW.id; ELSE b:=NEW.batch_id; END IF;
 IF EXISTS(SELECT 1 FROM public.ledger_batch WHERE workspace_id=w AND id=b) AND
 (NOT EXISTS(SELECT 1 FROM public.ledger_entry WHERE workspace_id=w AND batch_id=b) OR EXISTS(SELECT 1 FROM public.ledger_entry WHERE workspace_id=w AND batch_id=b GROUP BY asset HAVING sum(delta)<>0)) THEN
  RAISE EXCEPTION 'Unbalanced or empty ledger batch' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER check_batch_at_commit AFTER INSERT ON ledger_batch DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.perene_check_batch();
CREATE CONSTRAINT TRIGGER check_entries_at_commit AFTER INSERT ON ledger_entry DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.perene_check_batch();
INSERT INTO schema_migration(version) VALUES(6);
\endif
COMMIT;
