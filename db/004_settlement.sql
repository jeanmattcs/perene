\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=4) AS already_applied \gset
\if :already_applied
\echo Migration 004 already applied
\else
ALTER TABLE workspace ADD COLUMN demo_now timestamptz NOT NULL DEFAULT '2026-11-28T12:00:00Z';
ALTER TABLE succession_case ADD COLUMN revoked_at timestamptz;
ALTER TABLE attestation ADD COLUMN resolved_at timestamptz;
ALTER TABLE claim DROP CONSTRAINT claim_state_check;
ALTER TABLE claim ADD CONSTRAINT claim_state_check CHECK(state IN ('INVITED','CLAIMED','VERIFIED','SETTLED'));
ALTER TABLE opinion ADD CONSTRAINT opinion_claim_identity UNIQUE(workspace_id,id,claim_id);
CREATE TABLE dispute(workspace_id uuid NOT NULL,id uuid NOT NULL,case_id uuid NOT NULL,opened_by uuid NOT NULL,reason text NOT NULL,opened_at timestamptz NOT NULL,resolved_at timestamptz,resolved_by uuid,resolution text,PRIMARY KEY(workspace_id,id),FOREIGN KEY(workspace_id,case_id) REFERENCES succession_case(workspace_id,id),FOREIGN KEY(workspace_id,opened_by) REFERENCES actor(workspace_id,id),FOREIGN KEY(workspace_id,resolved_by) REFERENCES actor(workspace_id,id),CHECK((resolved_at IS NULL)=(resolved_by IS NULL)));
CREATE TABLE contest_window(workspace_id uuid NOT NULL,id uuid NOT NULL,claim_id uuid NOT NULL,opinion_id uuid NOT NULL,context_digest char(64) NOT NULL,opened_at timestamptz NOT NULL,closes_at timestamptz NOT NULL CHECK(closes_at>=opened_at),invalidated_at timestamptz,PRIMARY KEY(workspace_id,id),UNIQUE(workspace_id,id,claim_id),FOREIGN KEY(workspace_id,opinion_id,claim_id) REFERENCES opinion(workspace_id,id,claim_id));
CREATE UNIQUE INDEX one_window ON contest_window(workspace_id,claim_id) WHERE invalidated_at IS NULL;
CREATE TABLE approval(workspace_id uuid NOT NULL,id uuid NOT NULL,claim_id uuid NOT NULL,window_id uuid NOT NULL,action text NOT NULL CHECK(action IN ('PORTABILITY','REDEMPTION')),destination text NOT NULL CHECK(destination='DIRECT'),context_digest char(64) NOT NULL,chosen_at timestamptz NOT NULL,approved_at timestamptz,approved_by uuid,expires_at timestamptz,revoked_at timestamptz,PRIMARY KEY(workspace_id,id),UNIQUE(workspace_id,id,claim_id),FOREIGN KEY(workspace_id,window_id,claim_id) REFERENCES contest_window(workspace_id,id,claim_id),FOREIGN KEY(workspace_id,approved_by) REFERENCES actor(workspace_id,id),CHECK((approved_at IS NULL)=(approved_by IS NULL)),CHECK((approved_at IS NULL)=(expires_at IS NULL)));
CREATE UNIQUE INDEX one_approval ON approval(workspace_id,claim_id) WHERE revoked_at IS NULL;
CREATE TABLE quote(workspace_id uuid NOT NULL,id uuid NOT NULL,claim_id uuid NOT NULL,approval_id uuid NOT NULL,units bigint NOT NULL CHECK(units>0),price_cents bigint NOT NULL CHECK(price_cents>0),gross_cents bigint NOT NULL CHECK(gross_cents>=0),fee_cents bigint NOT NULL CHECK(fee_cents>=0),net_cents bigint NOT NULL CHECK(net_cents>=0 AND net_cents+fee_cents=gross_cents),expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL,PRIMARY KEY(workspace_id,id),UNIQUE(workspace_id,id,claim_id),FOREIGN KEY(workspace_id,approval_id,claim_id) REFERENCES approval(workspace_id,id,claim_id));
CREATE TABLE account(workspace_id uuid NOT NULL REFERENCES workspace(id),code text NOT NULL,asset text NOT NULL CHECK(asset IN ('UNITS','USD_CENTS')),opening_balance bigint NOT NULL CHECK(opening_balance>=0),balance bigint NOT NULL CHECK(balance>=0),PRIMARY KEY(workspace_id,code,asset));
CREATE TABLE settlement_order(workspace_id uuid NOT NULL,id uuid NOT NULL,claim_id uuid NOT NULL,quote_id uuid NOT NULL,actor_id uuid NOT NULL,idempotency_key uuid NOT NULL,action text NOT NULL CHECK(action IN ('PORTABILITY','REDEMPTION')),executed_at timestamptz NOT NULL,PRIMARY KEY(workspace_id,id),UNIQUE(workspace_id,claim_id),UNIQUE(workspace_id,actor_id,idempotency_key),FOREIGN KEY(workspace_id,quote_id,claim_id) REFERENCES quote(workspace_id,id,claim_id),FOREIGN KEY(workspace_id,actor_id) REFERENCES actor(workspace_id,id));
CREATE TABLE ledger_batch(workspace_id uuid NOT NULL,id uuid NOT NULL,order_id uuid NOT NULL,PRIMARY KEY(workspace_id,id),UNIQUE(workspace_id,order_id),FOREIGN KEY(workspace_id,order_id) REFERENCES settlement_order(workspace_id,id));
CREATE TABLE ledger_entry(workspace_id uuid NOT NULL,batch_id uuid NOT NULL,code text NOT NULL,asset text NOT NULL,delta bigint NOT NULL CHECK(delta<>0),PRIMARY KEY(workspace_id,batch_id,code,asset),FOREIGN KEY(workspace_id,batch_id) REFERENCES ledger_batch(workspace_id,id),FOREIGN KEY(workspace_id,code,asset) REFERENCES account(workspace_id,code,asset));
INSERT INTO schema_migration(version) VALUES(4);
\endif
COMMIT;
