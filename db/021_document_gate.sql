\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=21) AS already_applied \gset
\if :already_applied
\echo Migration 021 already applied
\else
-- Legacy rows remain historical; unexecuted claims with obsolete evidence require revalidation.
UPDATE claim SET state='CLAIMED', identity_revision=identity_revision+1 WHERE state='VERIFIED' AND EXISTS(
 SELECT 1 FROM evidence e WHERE e.workspace_id=claim.workspace_id AND e.claim_id=claim.id AND e.issuer_public_key IS NULL);
UPDATE succession_case SET shared_revision=shared_revision+1,version=version+1
 WHERE revoked_at IS NULL AND EXISTS(SELECT 1 FROM claim cl WHERE cl.workspace_id=succession_case.workspace_id AND cl.case_id=succession_case.id AND cl.state<>'SETTLED')
 AND EXISTS(SELECT 1 FROM evidence e WHERE e.workspace_id=succession_case.workspace_id AND e.case_id=succession_case.id AND e.kind='DEATH' AND e.issuer_public_key IS NULL);
CREATE OR REPLACE FUNCTION public.perene_require_live_settlement() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 PERFORM 1 FROM public.workspace w WHERE w.id=NEW.workspace_id AND w.expires_at>clock_timestamp() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Live settlement context required' USING ERRCODE='23514'; END IF;
 IF NOT EXISTS(
  SELECT 1 FROM public.quote q
  JOIN public.approval ap ON ap.workspace_id=q.workspace_id AND ap.id=q.approval_id
  JOIN public.contest_window win ON win.workspace_id=ap.workspace_id AND win.id=ap.window_id
  JOIN LATERAL (SELECT o.* FROM public.opinion o WHERE o.workspace_id=q.workspace_id AND o.claim_id=q.claim_id ORDER BY o.created_at DESC,o.id DESC LIMIT 1) op ON true
  JOIN public.claim cl ON cl.workspace_id=q.workspace_id AND cl.id=q.claim_id
  JOIN public.succession_case k ON k.workspace_id=cl.workspace_id AND k.id=cl.case_id
  JOIN public.workspace w ON w.id=k.workspace_id
  JOIN public.position p ON p.workspace_id=k.workspace_id AND p.id=k.position_id
  JOIN public.product_terms t ON t.code=p.terms_code AND t.version=p.terms_version
  JOIN public.actor reviewer ON reviewer.workspace_id=ap.workspace_id AND reviewer.id=ap.approved_by
  WHERE q.workspace_id=NEW.workspace_id AND q.id=NEW.quote_id AND q.claim_id=NEW.claim_id
  AND NEW.executed_at=w.demo_now AND cl.state='VERIFIED' AND k.revoked_at IS NULL
  AND q.ordinal=(SELECT max(ordinal) FROM public.quote WHERE workspace_id=q.workspace_id AND claim_id=q.claim_id)
  AND q.units=cl.reserved_units AND q.position_id=p.id AND q.price_cents=p.price_cents
  AND q.price_version=(SELECT max(version) FROM public.price_version WHERE workspace_id=p.workspace_id AND position_id=p.id)
  AND q.terms_code=p.terms_code AND q.terms_version=p.terms_version
  AND q.created_at<=NEW.executed_at AND q.expires_at>NEW.executed_at
  AND ap.revoked_at IS NULL AND ap.approved_at<=NEW.executed_at AND ap.expires_at>NEW.executed_at
  AND reviewer.role='OPERATOR' AND win.invalidated_at IS NULL AND win.closes_at<=NEW.executed_at
  AND ap.context_digest=win.context_digest AND win.context_digest=op.input_digest
  AND op.outcome='ELIGIBLE' AND op.shared_revision=k.shared_revision AND op.identity_revision=cl.identity_revision
  AND NOT EXISTS(SELECT 1 FROM public.dispute d WHERE d.workspace_id=k.workspace_id AND d.case_id=k.id AND d.resolved_at IS NULL)
  AND NOT EXISTS(SELECT 1 FROM public.attestation a WHERE a.workspace_id=k.workspace_id AND a.case_id=k.id AND a.decision='CONTEST' AND a.resolved_at IS NULL)
  AND (SELECT count(DISTINCT a.guardian_id) FROM public.attestation a WHERE a.workspace_id=k.workspace_id AND a.case_id=k.id AND a.decision='CONFIRM' AND a.shared_revision=k.shared_revision AND a.guardian_set_version=(SELECT max(version) FROM public.case_guardian_set WHERE workspace_id=k.workspace_id AND case_id=k.id))>=2
  AND EXISTS(SELECT 1 FROM (SELECT status,submitted_by,reviewed_by,issuer_public_key,validation_codes FROM public.evidence e WHERE e.workspace_id=k.workspace_id AND e.case_id=k.id AND e.claim_id IS NULL AND e.kind='DEATH' ORDER BY submitted_at DESC,id DESC LIMIT 1) latest WHERE latest.status='APPROVED' AND latest.submitted_by<>latest.reviewed_by AND latest.issuer_public_key IS NOT NULL AND cardinality(latest.validation_codes)=0)
  AND ((NEW.action='PORTABILITY' AND q.gross_cents=0 AND q.fee_cents=0 AND q.net_cents=0)
    OR (NEW.action='REDEMPTION' AND q.gross_cents::numeric=q.units::numeric*q.price_cents
      AND q.fee_cents::numeric=CASE WHEN (NEW.executed_at AT TIME ZONE 'UTC')::date < p.acquired_on+t.lock_days
       THEN round(q.gross_cents::numeric*t.penalty_bps/10000) ELSE 0 END))
 ) THEN
  RAISE EXCEPTION 'Live settlement context required' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
INSERT INTO schema_migration(version) VALUES(21);
\endif
COMMIT;
