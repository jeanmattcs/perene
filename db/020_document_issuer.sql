\set ON_ERROR_STOP on
BEGIN;
SELECT EXISTS(SELECT 1 FROM schema_migration WHERE version=20) AS already_applied \gset
\if :already_applied
\echo Migration 020 already applied
\else
CREATE TABLE document_issuer(
 workspace_id uuid PRIMARY KEY REFERENCES workspace(id) ON DELETE CASCADE,
 signing_key bytea NOT NULL CHECK(octet_length(signing_key)<=512),
 public_key text NOT NULL CHECK(length(public_key)<=512)
);
ALTER TABLE evidence ADD COLUMN issuer_public_key text CHECK(length(issuer_public_key)<=512);
CREATE OR REPLACE FUNCTION public.perene_document_required() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NEW.document_payload IS NULL OR NEW.issuer_public_key IS NULL OR NOT EXISTS(
   SELECT 1 FROM public.document_issuer i WHERE i.workspace_id=NEW.workspace_id AND i.public_key=NEW.issuer_public_key
 ) THEN RAISE EXCEPTION 'New evidence requires workspace issuer' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
INSERT INTO schema_migration(version) VALUES(20);
\endif
COMMIT;
