\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=19) AS already_applied \gset
\if :already_applied
\echo Migration 019 already applied
\else
ALTER TABLE evidence ADD COLUMN document_payload text, ADD COLUMN document_signature text,
 ADD COLUMN document_digest text, ADD COLUMN validation_codes text[], ADD COLUMN review_reason text;
ALTER TABLE evidence ADD CONSTRAINT evidence_document_shape CHECK (
 (document_payload IS NULL AND document_signature IS NULL AND document_digest IS NULL AND validation_codes IS NULL)
 OR (document_payload IS NOT NULL AND octet_length(document_payload)<=8192 AND document_signature IS NOT NULL
 AND octet_length(document_signature)<=512 AND document_digest ~ '^[0-9a-f]{64}$' AND document_digest IS NOT NULL
 AND validation_codes IS NOT NULL AND (status<>'APPROVED' OR cardinality(validation_codes)=0)));
ALTER TABLE evidence ADD CONSTRAINT evidence_reason_length CHECK (review_reason IS NULL OR length(review_reason)<=160);
CREATE FUNCTION public.perene_document_required() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NEW.document_payload IS NULL THEN RAISE EXCEPTION 'New evidence requires a document' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER evidence_document_required BEFORE INSERT ON evidence FOR EACH ROW EXECUTE FUNCTION public.perene_document_required();
INSERT INTO schema_migration(version) VALUES(19);
\endif
COMMIT;
