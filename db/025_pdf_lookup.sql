\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=25) AS already_applied \gset
\if :already_applied
\echo Migration 025 already applied
\else
CREATE INDEX document_pdf_digest_scope ON document_pdf(digest,workspace_id);
INSERT INTO schema_migration(version) VALUES(25);
\endif
COMMIT;
