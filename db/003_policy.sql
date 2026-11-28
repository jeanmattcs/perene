\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=3) AS already_applied \gset
\if :already_applied
\echo Migration 003 already applied
\else
ALTER TABLE actor ADD COLUMN jurisdiction text;
ALTER TABLE actor ADD COLUMN birth_date date;
UPDATE actor SET jurisdiction=CASE display_name WHEN 'Clara Almeida' THEN 'AST' WHEN 'Miguel Almeida' THEN 'MER' WHEN 'Lia Duarte' THEN 'MER' WHEN 'Theo Duarte' THEN 'SOL' END,birth_date=CASE display_name WHEN 'Lia Duarte' THEN DATE '2011-05-12' ELSE DATE '1990-01-15' END WHERE role='BENEFICIARY';
ALTER TABLE actor ADD CONSTRAINT beneficiary_demographics CHECK(role<>'BENEFICIARY' OR (jurisdiction IS NOT NULL AND birth_date IS NOT NULL));
ALTER TABLE succession_case ADD COLUMN event_date date NOT NULL DEFAULT DATE '2026-11-28';
ALTER TABLE evidence DROP CONSTRAINT evidence_kind_check;
ALTER TABLE evidence ADD CONSTRAINT evidence_kind_check CHECK(kind IN ('DEATH','IDENTITY','DOCUMENT','RESIDENCE','REPRESENTATION','SUPERVISED_ACCOUNT'));
CREATE TABLE policy_version(code text NOT NULL,version integer NOT NULL CHECK(version>0),effective_from date NOT NULL,config_json text NOT NULL,PRIMARY KEY(code,version));
INSERT INTO policy_version(code,version,effective_from,config_json) VALUES
('AST',1,'2026-01-01','{"code":"AST","version":1,"effectiveFrom":"2026-01-01","requiredEvidence":["IDENTITY","DOCUMENT","DEATH"],"minorMode":"representative","directReceiptAllowed":true,"contestDays":7,"allowedActions":["PORTABILITY","REDEMPTION"],"ruleRefs":["AST-1.1","AST-1.2"]}'),
('MER',1,'2026-01-01','{"code":"MER","version":1,"effectiveFrom":"2026-01-01","requiredEvidence":["IDENTITY","DOCUMENT","DEATH","RESIDENCE"],"minorMode":"supervised","directReceiptAllowed":true,"contestDays":15,"allowedActions":["PORTABILITY","REDEMPTION"],"ruleRefs":["MER-1.1","MER-1.2"]}');
CREATE TABLE opinion(workspace_id uuid NOT NULL,id uuid NOT NULL,case_id uuid NOT NULL,claim_id uuid NOT NULL,shared_revision bigint NOT NULL,identity_revision bigint NOT NULL,outcome text NOT NULL CHECK(outcome IN ('ELIGIBLE','REVIEW_REQUIRED','DENIED')),input_digest char(64) NOT NULL,policy_digest char(64) NOT NULL,result_json text NOT NULL,created_at timestamptz NOT NULL,created_by uuid NOT NULL,PRIMARY KEY(workspace_id,id),FOREIGN KEY(workspace_id,claim_id,case_id) REFERENCES claim(workspace_id,id,case_id),FOREIGN KEY(workspace_id,created_by) REFERENCES actor(workspace_id,id));
CREATE INDEX opinion_latest ON opinion(workspace_id,claim_id,created_at DESC,id DESC);
INSERT INTO schema_migration(version) VALUES(3);
\endif
COMMIT;
