\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=24) AS already_applied \gset
\if :already_applied
\echo Migration 024 already applied
\else
ALTER TABLE document_pdf ADD COLUMN evidence_id uuid;
ALTER TABLE document_pdf ADD FOREIGN KEY(workspace_id,evidence_id) REFERENCES evidence(workspace_id,id) ON DELETE CASCADE;
ALTER TABLE document_pdf DROP CONSTRAINT document_pdf_check;
ALTER TABLE document_pdf ADD CONSTRAINT document_pdf_source CHECK(
 (workspace_id IS NULL AND act_id IS NULL AND evidence_id IS NULL AND code='9e6dc404-5a7d-4e0d-a632-6f6db5881a71') OR
 (workspace_id IS NOT NULL AND act_id IS NOT NULL AND evidence_id IS NULL AND code=act_id) OR
 (workspace_id IS NOT NULL AND act_id IS NULL AND evidence_id IS NOT NULL AND code=evidence_id));
INSERT INTO schema_migration(version) VALUES(24);
\endif
COMMIT;
