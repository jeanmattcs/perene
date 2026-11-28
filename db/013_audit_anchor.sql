\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=13) AS already_applied \gset
\if :already_applied
\echo Migration 013 already applied
\else
CREATE TABLE audit_checkpoint(
 workspace_id uuid NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
 id uuid NOT NULL,seq bigint NOT NULL CHECK(seq>0 AND seq<=10000),
 head text NOT NULL CHECK(head ~ '^[0-9a-f]{64}$'),
 nonce bytea NOT NULL CHECK(octet_length(nonce)=32),
 commitment text NOT NULL CHECK(commitment ~ '^[0-9a-f]{64}$'),
 network text NOT NULL CHECK(network='LOCAL_EVM'),chain_id bigint NOT NULL CHECK(chain_id=11155111),
 contract text NOT NULL CHECK(contract ~ '^0x[0-9a-f]{40}$'),publisher text NOT NULL CHECK(publisher ~ '^0x[0-9a-f]{40}$'),
 genesis_hash text NOT NULL CHECK(genesis_hash ~ '^0x[0-9a-f]{64}$'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(workspace_id,id),UNIQUE(commitment),UNIQUE(workspace_id,seq,network,chain_id,contract,genesis_hash)
);
CREATE TABLE audit_anchor_outbox(
 workspace_id uuid NOT NULL,checkpoint_id uuid NOT NULL,
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','SUBMITTED','CONFIRMED','RETRYABLE_ERROR','FAILED')),
 attempts int NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 lease_token uuid,lease_until timestamptz,tx_hash text,block_hash text,block_number bigint,last_error text CHECK(length(last_error)<=80),
 PRIMARY KEY(workspace_id,checkpoint_id),
 FOREIGN KEY(workspace_id,checkpoint_id) REFERENCES audit_checkpoint(workspace_id,id) ON DELETE CASCADE,
 CHECK((lease_token IS NULL)=(lease_until IS NULL)),
 CHECK(tx_hash IS NULL OR tx_hash ~ '^0x[0-9a-f]{64}$'),CHECK(block_hash IS NULL OR block_hash ~ '^0x[0-9a-f]{64}$'),
 CHECK(status<>'CONFIRMED' OR (tx_hash IS NOT NULL AND block_hash IS NOT NULL AND block_number IS NOT NULL AND block_number>=0))
);
CREATE INDEX anchor_due ON audit_anchor_outbox(next_attempt_at) WHERE status IN ('PENDING','SUBMITTED','RETRYABLE_ERROR');
CREATE FUNCTION public.perene_anchor_lock_workspace(w uuid) RETURNS TABLE(seq bigint,head text) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT audit_seq,audit_head::text FROM public.workspace WHERE id=w AND expires_at>clock_timestamp() FOR UPDATE
$$;
REVOKE ALL ON FUNCTION public.perene_anchor_lock_workspace(uuid) FROM PUBLIC;
INSERT INTO schema_migration(version) VALUES(13);
\endif
COMMIT;
