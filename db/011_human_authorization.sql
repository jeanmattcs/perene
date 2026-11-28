\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=11) AS already_applied \gset
\if :already_applied
\echo Migration 011 already applied
\else
ALTER TABLE actor DROP CONSTRAINT actor_role_check;
ALTER TABLE actor ADD CONSTRAINT actor_role_check CHECK(role IN ('HOLDER','BENEFICIARY','GUARDIAN','OPERATOR','ADVISOR','FINANCIAL_AUTHORIZER'));
CREATE UNIQUE INDEX one_financial_authorizer ON actor(workspace_id) WHERE role='FINANCIAL_AUTHORIZER';
INSERT INTO actor(workspace_id,id,role,display_name) SELECT id,gen_random_uuid(),'FINANCIAL_AUTHORIZER','Autorizador financeiro' FROM workspace;
-- Legacy evidence and orders are historical; no synthetic approval is backfilled.
ALTER TABLE evidence ADD CONSTRAINT evidence_no_self_review CHECK(reviewed_by IS NULL OR reviewed_by<>submitted_by) NOT VALID;
ALTER TABLE quote ADD COLUMN issued_at timestamptz NOT NULL DEFAULT clock_timestamp(), ADD COLUMN authorization_protocol int;
ALTER TABLE quote ALTER COLUMN authorization_protocol SET DEFAULT 1;
ALTER TABLE quote ADD CHECK(authorization_protocol IS NULL OR authorization_protocol=1);
CREATE INDEX quote_latest ON quote(workspace_id,claim_id,issued_at DESC,id DESC);
CREATE TABLE quote_authorization(
 workspace_id uuid NOT NULL,quote_id uuid NOT NULL,actor_id uuid NOT NULL,authorized_at timestamptz NOT NULL,
 PRIMARY KEY(workspace_id,quote_id),
 FOREIGN KEY(workspace_id,quote_id) REFERENCES quote(workspace_id,id) ON DELETE CASCADE,
 FOREIGN KEY(workspace_id,actor_id) REFERENCES actor(workspace_id,id)
);
CREATE FUNCTION public.perene_check_quote_authorizer() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.actor WHERE workspace_id=NEW.workspace_id AND id=NEW.actor_id AND role='FINANCIAL_AUTHORIZER') THEN
  RAISE EXCEPTION 'Independent financial authorizer required' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER quote_authorizer_role BEFORE INSERT ON quote_authorization FOR EACH ROW EXECUTE FUNCTION public.perene_check_quote_authorizer();
CREATE FUNCTION public.perene_require_quote_authorization() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.quote_authorization qa JOIN public.quote q ON q.workspace_id=qa.workspace_id AND q.id=qa.quote_id WHERE qa.workspace_id=NEW.workspace_id AND qa.quote_id=NEW.quote_id AND q.claim_id=NEW.claim_id AND q.authorization_protocol=1 AND qa.actor_id<>NEW.actor_id AND qa.authorized_at<=NEW.executed_at AND q.expires_at>NEW.executed_at) THEN
  RAISE EXCEPTION 'Exact quote authorization required' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER order_requires_quote_authorization BEFORE INSERT ON settlement_order FOR EACH ROW EXECUTE FUNCTION public.perene_require_quote_authorization();
INSERT INTO schema_migration(version) VALUES(11);
\endif
COMMIT;
