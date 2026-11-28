\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=10) AS already_applied \gset
\if :already_applied
\echo Migration 010 already applied
\else
CREATE TABLE case_guardian_set(workspace_id uuid NOT NULL,case_id uuid NOT NULL,version bigint NOT NULL CHECK(version>0),created_by uuid NOT NULL,reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(workspace_id,case_id,version),FOREIGN KEY(workspace_id,case_id) REFERENCES succession_case(workspace_id,id) ON DELETE CASCADE,FOREIGN KEY(workspace_id,created_by) REFERENCES actor(workspace_id,id));
CREATE TABLE case_guardian_member(workspace_id uuid NOT NULL,case_id uuid NOT NULL,set_version bigint NOT NULL,actor_id uuid NOT NULL,PRIMARY KEY(workspace_id,case_id,set_version,actor_id),FOREIGN KEY(workspace_id,case_id,set_version) REFERENCES case_guardian_set(workspace_id,case_id,version) ON DELETE CASCADE,FOREIGN KEY(workspace_id,actor_id) REFERENCES actor(workspace_id,id));
INSERT INTO case_guardian_set(workspace_id,case_id,version,created_by,reason,created_at) SELECT workspace_id,id,1,reported_by,'ORIGINAL_INSTRUCTION',reported_at FROM succession_case;
INSERT INTO case_guardian_member(workspace_id,case_id,set_version,actor_id) SELECT c.workspace_id,c.id,1,g.actor_id FROM succession_case c JOIN guardian_member g ON g.workspace_id=c.workspace_id AND g.instruction_id=c.instruction_id;
ALTER TABLE attestation ADD COLUMN guardian_set_version bigint NOT NULL DEFAULT 1;
ALTER TABLE attestation DROP CONSTRAINT attestation_workspace_id_instruction_id_guardian_id_fkey;
ALTER TABLE attestation ADD FOREIGN KEY(workspace_id,case_id,guardian_set_version,guardian_id) REFERENCES case_guardian_member(workspace_id,case_id,set_version,actor_id);
INSERT INTO schema_migration(version) VALUES(10);
\endif
COMMIT;
