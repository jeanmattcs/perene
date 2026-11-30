# Modelo de dados vigente - schema 025

Revisao 30/11/2026. PostgreSQL 17, migrations 001-025. Este e o mapa logico do schema, nao substitui o DDL, nem confirma a execucao de uma instalacao limpa. Todas as alteracoes devem partir das migrations existentes. Nenhuma migration deve ser reescrita apos publicacao.

## Grupos e entidades

| Entidade | Papel e vinculos principais |
| --- | --- |
| workspace | Raiz de isolamento, scenario, expiracao, relogio de demo, sequencia/head de auditoria |
| actor | Personagens por workspace; papeis, jurisdicao e nascimento de beneficiarios |
| demo_session | Hash de token, CSRF, ator e expiracao; revogavel |
| position | Posicao do titular, cotas, preco e versao |
| instruction | Versao da vontade por posicao; vigente ou historica |
| allocation | Beneficiario e percentual por instrucao |
| guardian_member | Tres membros do conjunto inicial |
| succession_case | Caso unico por posicao, instrucao capturada, revisoes e evento |
| claim | Reivindicacao individual, cotas reservadas, estado e identity_revision |
| invitation | Convite por claim, expiracao, consumo ou revogacao |
| evidence | Provas do caso/claim, fonte assinada, status e revisao humana |
| attestation | Voto por guardiao, revisao e conjunto vigente |
| case_guardian_set | Versoes do conjunto de guardioes de um caso |
| case_guardian_member | Membros de cada versao do conjunto |
| policy_version | Catalogo de regras por codigo, versao e vigencia, global |
| opinion | Parecer por claim, revisoes, digest de contexto e resultado |
| representation | Vinculo versionado claim/representante, retirada por nova versao |
| dispute | Contestacao e resolucao, vinculadas ao caso |
| contest_window | Prazo por claim/parecer, contexto e invalidacao |
| approval | Escolha e revisao institucional, destino, janela e contexto |
| quote | Cotacao exata por approval/claim, valores, prazo, termos/preco e destino |
| quote_authorization | Autorizacao humana independente da cotacao exata |
| product_terms | Termos versionados globais, moeda, carencia, penalidade |
| price_version | Preco versionado por posicao |
| account | Conta e ativo por workspace, abertura e saldo |
| settlement_order | Ordem unica por claim e chave idempotente por ator |
| ledger_batch | Lote unico por ordem |
| ledger_entry | Lancamentos por lote/conta/ativo |
| audit_event | Cadeia de eventos por workspace e sequencia, fatos e hashes |
| audit_checkpoint | Compromisso de auditoria opcional por workspace |
| audit_anchor_outbox | Fila de publicacao/recibo da ancora local, lease e falhas |
| document_issuer | Emissor ECDSA persistente isolado por workspace |
| actor_contact | Contatos ficticios, principal e caixa de demonstracao |
| contact_attempt | Tentativas de notificacao e recuperacao de contato |
| document_act | Ato assinado, evento de auditoria, recurso e snapshot |
| document_pdf | Bytes registrados e digest, ligados ao ato ou evidencia; amostra publica isolada |
| schema_migration | Controle de versoes aplicadas |

A view audit_anchor_summary oferece projecao estreita da ancora, sem conceder acesso ao worker ao conjunto de dados patrimoniais. A tabela policy_version e product_terms sao catalogos globais; schema_migration e metadado. A amostra publica de document_pdf tem codigo reservado, sem workspace. Demais registros de negocio sao isolados por workspace. O DDL gerado abaixo lista as definicoes encontradas.

## Relacoes principais (logicas, nao todas as FKs)

```mermaid
erDiagram
 WORKSPACE ||--o{ ACTOR : contains
 WORKSPACE ||--o{ DEMO_SESSION : owns
 ACTOR ||--o{ POSITION : holds
 POSITION ||--o{ INSTRUCTION : versions
 INSTRUCTION ||--o{ ALLOCATION : assigns
 INSTRUCTION ||--o{ GUARDIAN_MEMBER : names
 POSITION ||--o| SUCCESSION_CASE : opens
 INSTRUCTION ||--o{ SUCCESSION_CASE : captured
 SUCCESSION_CASE ||--o{ CLAIM : contains
 CLAIM ||--o{ INVITATION : receives
 SUCCESSION_CASE ||--o{ EVIDENCE : includes
 CLAIM o|--o{ EVIDENCE : scopes
 SUCCESSION_CASE ||--o{ CASE_GUARDIAN_SET : versions
 CASE_GUARDIAN_SET ||--o{ CASE_GUARDIAN_MEMBER : members
 SUCCESSION_CASE ||--o{ ATTESTATION : votes
 SUCCESSION_CASE ||--o{ DISPUTE : disputes
 CLAIM ||--o{ REPRESENTATION : versions
 CLAIM ||--o{ OPINION : decisions
 OPINION ||--o{ CONTEST_WINDOW : gates
 CONTEST_WINDOW ||--o{ APPROVAL : choices
 APPROVAL ||--o{ QUOTE : prices
 QUOTE ||--o{ QUOTE_AUTHORIZATION : authorizes
 CLAIM ||--o| SETTLEMENT_ORDER : settles
 SETTLEMENT_ORDER ||--|| LEDGER_BATCH : posts
 LEDGER_BATCH ||--o{ LEDGER_ENTRY : entries
 ACCOUNT ||--o{ LEDGER_ENTRY : updates
 WORKSPACE ||--o{ AUDIT_EVENT : chains
 AUDIT_EVENT ||--o{ DOCUMENT_ACT : records
 DOCUMENT_ACT o|--o| DOCUMENT_PDF : exports
 EVIDENCE o|--o| DOCUMENT_PDF : exports
```

## Invariantes e fronteiras

| Invariante | Controle e fonte |
| --- | --- |
| Isolamento | FKs compostas workspace/id, sessao e filtros de leitura/comando. Nao e RLS; runtime compartilha banco. |
| Registro | Versoes unicas, uma instrucao vigente, distribuicao 10000 basis points e tres guardioes distintos; Domain Registry e migration 001. |
| Sucessao | Caso unico por posicao; claim referencia alocacao da instrucao capturada; revisoes de contexto invalidam votos/provas/pareceres aplicaveis. 002-003,010,012. |
| Quorum | 2 de 3 membros vigentes e zero contestacoes; nao autoriza pagamento. 010 e handlers de sucessao. |
| Decisao | Parecer versionado guarda hashes de entrada/politica e fundamentos assinados no ato; evidencia nova pode invalidar opiniao sem reescrever ato historico. |
| Financeiro | Cotas e centavos inteiros; bruto=liquido+taxa; ordem unica por claim; conservacao por ativo, saldo nao negativo e lancamentos exatos conferidos no commit. 004,006-007,011-012,016-018. |
| Destino | DIRECT adulto elegivel; SUPERVISED segregado por representacao vigente e provas; sem destino arbitrario. 012,016-018. |
| Atomicidade | Lock por workspace e revalidacao de contexto; ordem/lote/lancamentos/recibo/evento no mesmo commit; rollback integral em erro. |
| Auditoria | Sequencia/hash encadeado, fatos canonicos, head; runtime sem reescrita arbitraria; nao prova contra DBA comprometido. |
| Documentos | Emissor persistente por workspace; prova sintetica assinada, revisao independente e contexto; ato nao reconstruido de estado atual. 019-022. |
| PDF | code unico; bytes 100-131072, digest hex 64; origem exclusiva ato/evidencia ou amostra publica; indice digest/workspace; cascade da fonte. 023-025. |
| Retencao | Expiracao de workspace/sessao e purge por manutencao; preservar lease de ancora; sem dados reais. 008,015 e incrementos de FK. |

## Evolucao e operacao

- 001-004: nucleo; 005 privilegios; 006-008 integridade/funding/manutencao; 009 Solaris; 010-012 guardioes, autorizacao e representacao; 013-015 ancora/retencao; 016-018 exatidao/conciliacao/guard relacional; 019-022 documentos/emissor/gate/atos; 023-025 PDFs.
- Papeis de banco: runtime, manutencao e ancora distintos; scripts db/runtime-role.sql, maintenance-role.sql, anchor-role.sql. A API nao publica blockchain; worker so usa a porta da ancora.
- Dossie e uma projecao autorizada, nao tabela ou workflow independente. Nao duplicar dados historicos para a interface.
- A instalacao limpa e replay 001-022 foram validados historicamente; schema 025 exige reexecucao no candidato. Nao inferir numero de tabelas em banco ativo apenas pelo DDL.
- Referencias: [arquitetura](ARCHITECTURE_CURRENT.md), [seguranca V5](BACKEND_SECURITY_V5.md), [representacao](SUPERVISED_REPRESENTATION_V1.md), [PDF](PDF_VERIFICATION_V1.md), [dossie](SUCCESSION_DOSSIER_V1.md).

## Catalogo gerado automaticamente

Definicoes CREATE TABLE/VIEW nas migrations; nao e introspeccao de banco ativo.

| Objeto | Tipo | Migration |
| --- | --- | --- |
| account | table | [004_settlement.sql:19](../db/004_settlement.sql#L19) |
| actor | table | [001_registry.sql:4](../db/001_registry.sql#L4) |
| actor_contact | table | [022_cartorio_acts.sql:7](../db/022_cartorio_acts.sql#L7) |
| allocation | table | [001_registry.sql:10](../db/001_registry.sql#L10) |
| approval | table | [004_settlement.sql:16](../db/004_settlement.sql#L16) |
| attestation | table | [002_succession.sql:19](../db/002_succession.sql#L19) |
| audit_anchor_outbox | table | [013_audit_anchor.sql:19](../db/013_audit_anchor.sql#L19) |
| audit_checkpoint | table | [013_audit_anchor.sql:7](../db/013_audit_anchor.sql#L7) |
| audit_event | table | [001_registry.sql:12](../db/001_registry.sql#L12) |
| case_guardian_member | table | [010_guardian_sets.sql:8](../db/010_guardian_sets.sql#L8) |
| case_guardian_set | table | [010_guardian_sets.sql:7](../db/010_guardian_sets.sql#L7) |
| claim | table | [002_succession.sql:14](../db/002_succession.sql#L14) |
| contact_attempt | table | [022_cartorio_acts.sql:16](../db/022_cartorio_acts.sql#L16) |
| contest_window | table | [004_settlement.sql:14](../db/004_settlement.sql#L14) |
| demo_session | table | [001_registry.sql:5](../db/001_registry.sql#L5) |
| dispute | table | [004_settlement.sql:13](../db/004_settlement.sql#L13) |
| document_act | table | [022_cartorio_acts.sql:27](../db/022_cartorio_acts.sql#L27) |
| document_issuer | table | [020_document_issuer.sql:7](../db/020_document_issuer.sql#L7) |
| document_pdf | table | [023_document_pdf.sql:7](../db/023_document_pdf.sql#L7) |
| evidence | table | [002_succession.sql:17](../db/002_succession.sql#L17) |
| guardian_member | table | [001_registry.sql:11](../db/001_registry.sql#L11) |
| instruction | table | [001_registry.sql:8](../db/001_registry.sql#L8) |
| invitation | table | [002_succession.sql:15](../db/002_succession.sql#L15) |
| ledger_batch | table | [004_settlement.sql:21](../db/004_settlement.sql#L21) |
| ledger_entry | table | [004_settlement.sql:22](../db/004_settlement.sql#L22) |
| opinion | table | [003_policy.sql:18](../db/003_policy.sql#L18) |
| policy_version | table | [003_policy.sql:14](../db/003_policy.sql#L14) |
| position | table | [001_registry.sql:7](../db/001_registry.sql#L7) |
| price_version | table | [006_financial_integrity.sql:11](../db/006_financial_integrity.sql#L11) |
| product_terms | table | [006_financial_integrity.sql:7](../db/006_financial_integrity.sql#L7) |
| quote | table | [004_settlement.sql:18](../db/004_settlement.sql#L18) |
| quote_authorization | table | [011_human_authorization.sql:17](../db/011_human_authorization.sql#L17) |
| representation | table | [012_supervised_representation.sql:9](../db/012_supervised_representation.sql#L9) |
| schema_migration | table | [002_succession.sql:3](../db/002_succession.sql#L3) |
| settlement_order | table | [004_settlement.sql:20](../db/004_settlement.sql#L20) |
| succession_case | table | [002_succession.sql:13](../db/002_succession.sql#L13) |
| workspace | table | [001_registry.sql:2](../db/001_registry.sql#L2) |
| public.audit_anchor_summary | view | [014_anchor_summary.sql:8](../db/014_anchor_summary.sql#L8) |

### Sequencia de migrations

- [001_registry.sql](../db/001_registry.sql)
- [002_succession.sql](../db/002_succession.sql)
- [003_policy.sql](../db/003_policy.sql)
- [004_settlement.sql](../db/004_settlement.sql)
- [005_runtime_security.sql](../db/005_runtime_security.sql)
- [006_financial_integrity.sql](../db/006_financial_integrity.sql)
- [007_funding.sql](../db/007_funding.sql)
- [008_maintenance.sql](../db/008_maintenance.sql)
- [009_solaris.sql](../db/009_solaris.sql)
- [010_guardian_sets.sql](../db/010_guardian_sets.sql)
- [011_human_authorization.sql](../db/011_human_authorization.sql)
- [012_supervised_representation.sql](../db/012_supervised_representation.sql)
- [013_audit_anchor.sql](../db/013_audit_anchor.sql)
- [014_anchor_summary.sql](../db/014_anchor_summary.sql)
- [015_retention.sql](../db/015_retention.sql)
- [016_exact_settlement.sql](../db/016_exact_settlement.sql)
- [017_account_reconciliation.sql](../db/017_account_reconciliation.sql)
- [018_live_settlement.sql](../db/018_live_settlement.sql)
- [019_documents.sql](../db/019_documents.sql)
- [020_document_issuer.sql](../db/020_document_issuer.sql)
- [021_document_gate.sql](../db/021_document_gate.sql)
- [022_cartorio_acts.sql](../db/022_cartorio_acts.sql)
- [023_document_pdf.sql](../db/023_document_pdf.sql)
- [024_evidence_pdf.sql](../db/024_evidence_pdf.sql)
- [025_pdf_lookup.sql](../db/025_pdf_lookup.sql)
