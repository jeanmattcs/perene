\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=23) AS already_applied \gset
\if :already_applied
\echo Migration 023 already applied
\else
CREATE TABLE document_pdf(
 code uuid PRIMARY KEY,
 workspace_id uuid,
 act_id uuid,
 content bytea NOT NULL CHECK(octet_length(content) BETWEEN 100 AND 131072),
 digest text NOT NULL CHECK(digest ~ '^[0-9a-f]{64}$'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(workspace_id,act_id),
 FOREIGN KEY(workspace_id,act_id) REFERENCES document_act(workspace_id,id) ON DELETE CASCADE,
 CHECK((workspace_id IS NULL AND act_id IS NULL AND code='9e6dc404-5a7d-4e0d-a632-6f6db5881a71') OR
       (workspace_id IS NOT NULL AND act_id IS NOT NULL AND code=act_id))
);
INSERT INTO schema_migration(version) VALUES(23);
\endif
COMMIT;
