\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=12) AS already_applied \gset
\if :already_applied
\echo Migration 012 already applied
\else
ALTER TABLE actor DROP CONSTRAINT actor_role_check;
ALTER TABLE actor ADD CONSTRAINT actor_role_check CHECK(role IN ('HOLDER','BENEFICIARY','GUARDIAN','OPERATOR','ADVISOR','FINANCIAL_AUTHORIZER','REPRESENTATIVE'));
CREATE TABLE representation(
 workspace_id uuid NOT NULL,id uuid NOT NULL,claim_id uuid NOT NULL,version bigint NOT NULL CHECK(version>0),
 representative_id uuid,created_by uuid NOT NULL,fixture text NOT NULL CHECK(fixture IN ('VALID_LINK_FIXTURE','WITHDRAW_LINK_FIXTURE')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,id,claim_id), UNIQUE(workspace_id,claim_id,version),
 FOREIGN KEY(workspace_id,claim_id) REFERENCES claim(workspace_id,id) ON DELETE CASCADE,
 FOREIGN KEY(workspace_id,representative_id) REFERENCES actor(workspace_id,id),
 FOREIGN KEY(workspace_id,created_by) REFERENCES actor(workspace_id,id),
 CHECK((representative_id IS NULL)=(fixture='WITHDRAW_LINK_FIXTURE')),
 CHECK(representative_id IS NULL OR representative_id<>created_by)
);
CREATE UNIQUE INDEX one_rep_actor ON representation(workspace_id,representative_id) WHERE representative_id IS NOT NULL;
CREATE FUNCTION public.perene_check_representation() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.claim cl JOIN public.succession_case k ON k.workspace_id=cl.workspace_id AND k.id=cl.case_id JOIN public.actor b ON b.workspace_id=cl.workspace_id AND b.id=cl.beneficiary_id JOIN public.actor a ON a.workspace_id=cl.workspace_id AND a.id=NEW.created_by WHERE cl.workspace_id=NEW.workspace_id AND cl.id=NEW.claim_id AND cl.state IN ('CLAIMED','VERIFIED') AND k.revoked_at IS NULL AND b.birth_date<=k.event_date AND b.birth_date+interval '18 years'>k.event_date AND a.role='ADVISOR') OR (NEW.representative_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.actor WHERE workspace_id=NEW.workspace_id AND id=NEW.representative_id AND role='REPRESENTATIVE')) THEN
  RAISE EXCEPTION 'Invalid supervised representation' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER representation_roles BEFORE INSERT ON representation FOR EACH ROW EXECUTE FUNCTION public.perene_check_representation();
ALTER TABLE approval DROP CONSTRAINT approval_destination_check;
ALTER TABLE approval ADD COLUMN representation_id uuid;
ALTER TABLE approval ADD CHECK((destination='DIRECT' AND representation_id IS NULL) OR (destination='SUPERVISED' AND representation_id IS NOT NULL));
ALTER TABLE approval ADD FOREIGN KEY(workspace_id,representation_id,claim_id) REFERENCES representation(workspace_id,id,claim_id);
-- Explicit monotone quote ordinal per claim; old quotes keep NULL.
ALTER TABLE quote ADD COLUMN ordinal bigint CHECK(ordinal>0);
CREATE UNIQUE INDEX quote_ordinal ON quote(workspace_id,claim_id,ordinal) WHERE ordinal IS NOT NULL;
CREATE OR REPLACE FUNCTION public.perene_require_quote_authorization() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.quote_authorization qa JOIN public.quote q ON q.workspace_id=qa.workspace_id AND q.id=qa.quote_id JOIN public.approval ap ON ap.workspace_id=q.workspace_id AND ap.id=q.approval_id JOIN public.claim cl ON cl.workspace_id=q.workspace_id AND cl.id=q.claim_id JOIN public.succession_case k ON k.workspace_id=cl.workspace_id AND k.id=cl.case_id JOIN public.actor b ON b.workspace_id=cl.workspace_id AND b.id=cl.beneficiary_id
 WHERE qa.workspace_id=NEW.workspace_id AND qa.quote_id=NEW.quote_id AND q.claim_id=NEW.claim_id AND q.authorization_protocol=1 AND q.ordinal IS NOT NULL AND qa.actor_id<>NEW.actor_id AND qa.authorized_at<=NEW.executed_at AND q.expires_at>NEW.executed_at AND ap.action=NEW.action
 AND ((ap.destination='DIRECT' AND NEW.actor_id=cl.beneficiary_id AND b.birth_date<=k.event_date AND b.birth_date+interval '18 years'<=k.event_date)
 OR (ap.destination='SUPERVISED' AND EXISTS(SELECT 1 FROM public.representation r WHERE r.workspace_id=cl.workspace_id AND r.claim_id=cl.id AND r.id=ap.representation_id AND r.representative_id=NEW.actor_id AND r.version=(SELECT max(version) FROM public.representation WHERE workspace_id=cl.workspace_id AND claim_id=cl.id)))))
 THEN RAISE EXCEPTION 'Exact quote authorization required' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
-- Existing maintenance removes approvals before claims; representation cascades on claim deletion.
CREATE FUNCTION public.perene_check_supervised_batch() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE dest text; act text; u bigint; net bigint; gross bigint; fee bigint; batch uuid; expected int;
BEGIN
 SELECT 'SUPERVISED:'||ap.representation_id::text,ap.action,q.units,q.net_cents,q.gross_cents,q.fee_cents INTO dest,act,u,net,gross,fee
 FROM public.settlement_order o JOIN public.quote q ON q.workspace_id=o.workspace_id AND q.id=o.quote_id JOIN public.approval ap ON ap.workspace_id=q.workspace_id AND ap.id=q.approval_id WHERE o.workspace_id=NEW.workspace_id AND o.id=NEW.id AND ap.destination='SUPERVISED';
 IF dest IS NULL THEN RETURN NULL; END IF;
 SELECT id INTO batch FROM public.ledger_batch WHERE workspace_id=NEW.workspace_id AND order_id=NEW.id;
 expected:=CASE WHEN act='PORTABILITY' THEN 2 ELSE 3+CASE WHEN net>0 THEN 1 ELSE 0 END+CASE WHEN fee>0 THEN 1 ELSE 0 END END;
 IF batch IS NULL OR (SELECT count(*) FROM public.ledger_entry WHERE workspace_id=NEW.workspace_id AND batch_id=batch)<>expected OR EXISTS(
 SELECT 1 FROM public.ledger_entry e WHERE e.workspace_id=NEW.workspace_id AND e.batch_id=batch AND NOT (
 (e.code='HOLDER' AND e.asset='UNITS' AND e.delta=-u) OR
 (act='PORTABILITY' AND e.code=dest AND e.asset='UNITS' AND e.delta=u) OR
 (act='REDEMPTION' AND ((e.code='REDEEMED' AND e.asset='UNITS' AND e.delta=u) OR (e.code='RESERVE' AND e.asset='USD_CENTS' AND e.delta=-gross) OR (e.code=dest AND e.asset='USD_CENTS' AND e.delta=net) OR (e.code='FEES' AND e.asset='USD_CENTS' AND e.delta=fee)))))
 THEN RAISE EXCEPTION 'Invalid supervised destination ledger' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER check_supervised_order_at_commit AFTER INSERT ON settlement_order DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.perene_check_supervised_batch();
INSERT INTO schema_migration(version) VALUES(12);
\endif
COMMIT;
