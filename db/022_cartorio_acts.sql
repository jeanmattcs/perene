\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=22) AS already_applied \gset
\if :already_applied
\echo Migration 022 already applied
\else
CREATE TABLE actor_contact(
 workspace_id uuid NOT NULL, actor_id uuid NOT NULL, channel text NOT NULL CHECK(channel IN ('PRIMARY','DEMO_INBOX')),
 status text NOT NULL CHECK(status IN ('CURRENT','STALE')), PRIMARY KEY(workspace_id,actor_id,channel),
 FOREIGN KEY(workspace_id,actor_id) REFERENCES actor(workspace_id,id) ON DELETE CASCADE
);
INSERT INTO actor_contact(workspace_id,actor_id,channel,status)
 SELECT workspace_id,id,'PRIMARY',CASE WHEN display_name LIKE 'Miguel %' OR display_name LIKE 'Theo %' THEN 'STALE' ELSE 'CURRENT' END FROM actor WHERE role='BENEFICIARY';
INSERT INTO actor_contact(workspace_id,actor_id,channel,status)
 SELECT workspace_id,id,'DEMO_INBOX','CURRENT' FROM actor WHERE role='BENEFICIARY';
CREATE TABLE contact_attempt(
 workspace_id uuid NOT NULL,id uuid NOT NULL,claim_id uuid NOT NULL,invitation_id uuid,
 channel text NOT NULL CHECK(channel IN ('PRIMARY','DEMO_INBOX')), outcome text NOT NULL CHECK(outcome IN ('DELIVERED','STALE_CONTACT')),
 attempted_at timestamptz NOT NULL DEFAULT clock_timestamp(), actor_id uuid NOT NULL,
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,claim_id) REFERENCES claim(workspace_id,id) ON DELETE CASCADE,
 FOREIGN KEY(workspace_id,invitation_id) REFERENCES invitation(workspace_id,id) ON DELETE CASCADE,
 FOREIGN KEY(workspace_id,actor_id) REFERENCES actor(workspace_id,id),
 CHECK((outcome='DELIVERED')=(invitation_id IS NOT NULL))
);
CREATE INDEX contact_attempt_claim ON contact_attempt(workspace_id,claim_id,attempted_at DESC);
CREATE TABLE document_act(
 workspace_id uuid NOT NULL,id uuid NOT NULL,kind text NOT NULL CHECK(kind IN ('INSTRUCTION_PUBLISHED','EVENT_REPORTED','OPINION_ISSUED','SETTLEMENT_EXECUTED')),
 resource_id uuid NOT NULL, audit_seq bigint NOT NULL, claim_id uuid,
 payload text NOT NULL CHECK(octet_length(payload)<=16384), signature text NOT NULL CHECK(length(signature)<=512),
 digest text NOT NULL CHECK(digest ~ '^[0-9a-f]{64}$'), public_key text NOT NULL CHECK(length(public_key)<=512),
 PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,audit_seq), UNIQUE(workspace_id,kind,resource_id),
 FOREIGN KEY(workspace_id,audit_seq) REFERENCES audit_event(workspace_id,seq) ON DELETE CASCADE,
 FOREIGN KEY(workspace_id,claim_id) REFERENCES claim(workspace_id,id) ON DELETE CASCADE,
 CHECK((kind IN ('OPINION_ISSUED','SETTLEMENT_EXECUTED'))=(claim_id IS NOT NULL))
);
INSERT INTO schema_migration(version) VALUES(22);
\endif
COMMIT;
