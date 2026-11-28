\set ON_ERROR_STOP on
BEGIN;
CREATE TABLE IF NOT EXISTS schema_migration(version integer PRIMARY KEY,applied_at timestamptz NOT NULL DEFAULT now());
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=2) AS already_applied \gset
\if :already_applied
\echo Migration 002 already applied
\else
ALTER TABLE actor DROP CONSTRAINT actor_role_check;
ALTER TABLE actor ADD CONSTRAINT actor_role_check CHECK(role IN ('HOLDER','BENEFICIARY','GUARDIAN','OPERATOR','ADVISOR'));
INSERT INTO actor(workspace_id,id,role,display_name) SELECT w.id,gen_random_uuid(),roles.role,roles.name FROM workspace w CROSS JOIN (VALUES ('OPERATOR','Operador de compliance'),('ADVISOR','Assessor')) roles(role,name) WHERE NOT EXISTS(SELECT 1 FROM actor a WHERE a.workspace_id=w.id AND a.role=roles.role);
CREATE UNIQUE INDEX actor_single_staff ON actor(workspace_id,role) WHERE role IN ('HOLDER','OPERATOR','ADVISOR');
ALTER TABLE instruction ADD CONSTRAINT instruction_position_identity UNIQUE(workspace_id,id,position_id);
CREATE TABLE succession_case(workspace_id uuid NOT NULL,id uuid NOT NULL,position_id uuid NOT NULL,instruction_id uuid NOT NULL,reported_by uuid NOT NULL,reported_at timestamptz NOT NULL,shared_revision bigint NOT NULL DEFAULT 1 CHECK(shared_revision>0),version bigint NOT NULL DEFAULT 1 CHECK(version>0),PRIMARY KEY(workspace_id,id),UNIQUE(workspace_id,position_id),UNIQUE(workspace_id,id,instruction_id),FOREIGN KEY(workspace_id,instruction_id,position_id) REFERENCES instruction(workspace_id,id,position_id),FOREIGN KEY(workspace_id,reported_by) REFERENCES actor(workspace_id,id));
CREATE TABLE claim(workspace_id uuid NOT NULL,id uuid NOT NULL,case_id uuid NOT NULL,instruction_id uuid NOT NULL,beneficiary_id uuid NOT NULL,reserved_units bigint NOT NULL CHECK(reserved_units>0),state text NOT NULL DEFAULT 'INVITED' CHECK(state IN ('INVITED','CLAIMED','VERIFIED')),identity_revision bigint NOT NULL DEFAULT 0 CHECK(identity_revision>=0),PRIMARY KEY(workspace_id,id),UNIQUE(workspace_id,case_id,beneficiary_id),UNIQUE(workspace_id,id,case_id),FOREIGN KEY(workspace_id,case_id,instruction_id) REFERENCES succession_case(workspace_id,id,instruction_id),FOREIGN KEY(workspace_id,instruction_id,beneficiary_id) REFERENCES allocation(workspace_id,instruction_id,beneficiary_id));
CREATE TABLE invitation(workspace_id uuid NOT NULL,id uuid NOT NULL,claim_id uuid NOT NULL,expires_at timestamptz NOT NULL,used_at timestamptz,revoked_at timestamptz,PRIMARY KEY(workspace_id,id),FOREIGN KEY(workspace_id,claim_id) REFERENCES claim(workspace_id,id),CHECK(used_at IS NULL OR revoked_at IS NULL));
CREATE UNIQUE INDEX invitation_current ON invitation(workspace_id,claim_id) WHERE used_at IS NULL AND revoked_at IS NULL;
CREATE TABLE evidence(workspace_id uuid NOT NULL,id uuid NOT NULL,case_id uuid NOT NULL,claim_id uuid,kind text NOT NULL CHECK(kind IN ('DEATH','IDENTITY','DOCUMENT')),fixture_ref text NOT NULL,status text NOT NULL CHECK(status IN ('PENDING','APPROVED','REJECTED')),submitted_by uuid NOT NULL,reviewed_by uuid,submitted_at timestamptz NOT NULL,reviewed_at timestamptz,PRIMARY KEY(workspace_id,id),FOREIGN KEY(workspace_id,case_id) REFERENCES succession_case(workspace_id,id),FOREIGN KEY(workspace_id,claim_id,case_id) REFERENCES claim(workspace_id,id,case_id),FOREIGN KEY(workspace_id,submitted_by) REFERENCES actor(workspace_id,id),FOREIGN KEY(workspace_id,reviewed_by) REFERENCES actor(workspace_id,id),CHECK((kind='DEATH')=(claim_id IS NULL)),CHECK((status='PENDING')=(reviewed_by IS NULL)),CHECK((reviewed_by IS NULL)=(reviewed_at IS NULL)));
CREATE INDEX evidence_latest ON evidence(workspace_id,case_id,claim_id,kind,submitted_at DESC,id DESC);
CREATE TABLE attestation(workspace_id uuid NOT NULL,case_id uuid NOT NULL,instruction_id uuid NOT NULL,shared_revision bigint NOT NULL,guardian_id uuid NOT NULL,decision text NOT NULL CHECK(decision IN ('CONFIRM','CONTEST')),created_at timestamptz NOT NULL,PRIMARY KEY(workspace_id,case_id,shared_revision,guardian_id),FOREIGN KEY(workspace_id,case_id,instruction_id) REFERENCES succession_case(workspace_id,id,instruction_id),FOREIGN KEY(workspace_id,instruction_id,guardian_id) REFERENCES guardian_member(workspace_id,instruction_id,actor_id));
INSERT INTO schema_migration(version) VALUES(2);
\endif
COMMIT;
