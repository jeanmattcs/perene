# Modelo de dados vigente - schema 025

Revisão 30/11/2026. PostgreSQL 17, migrations 001-025. Este é o mapa lógico do schema, não substitui o DDL, nem confirma a execução de uma instalação limpa. Todas as alterações devem partir das migrations existentes. Nenhuma migration deve ser reescrita após publicação.

## Grupos e entidades

| Entidade | Papel e vínculos principais |
| --- | --- |
| workspace | Raiz de isolamento, scenario, expiração, relógio de demo, sequência/head de auditoria |
| actor | Personagens por workspace; papéis, jurisdição e nascimento de beneficiários |
| demo_session | Hash de token, CSRF, ator e expiração; revogável |
| position | Posição do titular, cotas, preço e versão |
| instruction | Versão da vontade por posição; vigente ou histórica |
| allocation | Beneficiário e percentual por instrução |
| guardian_member | Três membros do conjunto inicial |
| succession_case | Caso único por posição, instrução capturada, revisões e evento |
| claim | Reivindicação individual, cotas reservadas, estado e identity_revision |
| invitation | Convite por claim, expiração, consumo ou revogação |
| evidence | Provas do caso/claim, fonte assinada, status e revisão humana |
| attestation | Voto por guardião, revisão e conjunto vigente |
| case_guardian_set | Versões do conjunto de guardiões de um caso |
| case_guardian_member | Membros de cada versão do conjunto |
| policy_version | Catálogo de regras por código, versão e vigência, global |
| opinion | Parecer por claim, revisões, digest de contexto e resultado |
| representation | Vínculo versionado claim/representante, retirada por nova versão |
| dispute | Contestação e resolução, vinculadas ao caso |
| contest_window | Prazo por claim/parecer, contexto e invalidação |
| approval | Escolha e revisão institucional, destino, janela e contexto |
| quote | Cotação exata por approval/claim, valores, prazo, termos/preço e destino |
| quote_authorization | Autorização humana independente da cotação exata |
| product_terms | Termos versionados globais, moeda, carência, penalidade |
| price_version | Preço versionado por posição |
| account | Conta e ativo por workspace, abertura e saldo |
| settlement_order | Ordem única por claim e chave idempotente por ator |
| ledger_batch | Lote único por ordem |
| ledger_entry | Lançamentos por lote/conta/ativo |
| audit_event | Cadeia de eventos por workspace e sequência, fatos e hashes |
| audit_checkpoint | Compromisso de auditoria opcional por workspace |
| audit_anchor_outbox | Fila de publicação/recibo da âncora local, lease e falhas |
| document_issuer | Emissor ECDSA persistente isolado por workspace |
| actor_contact | Contatos fictícios, principal e caixa de demonstração |
| contact_attempt | Tentativas de notificação e recuperação de contato |
| document_act | Ato assinado, evento de auditoria, recurso e snapshot |
| document_pdf | Bytes registrados e digest, ligados ao ato ou evidência; amostra pública isolada |
| schema_migration | Controle de versões aplicadas |

A view audit_anchor_summary oferece projeção estreita da âncora, sem conceder acesso ao worker ao conjunto de dados patrimoniais. A tabela policy_version e product_terms são catálogos globais; schema_migration é metadado. A amostra pública de document_pdf tem código reservado, sem workspace. Demais registros de negócio são isolados por workspace. O DDL gerado abaixo lista as definições encontradas.

## Relações principais (lógicas, não todas as FKs)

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
| Isolamento | FKs compostas workspace/id, sessão e filtros de leitura/comando. Não e RLS; runtime compartilha banco. |
| Registro | Versões únicas, uma instrução vigente, distribuição 10000 basis points e três guardiões distintos; Domain Registry e migration 001. |
| Sucessão | Caso único por posição; claim referencia a alocação da instrução capturada; revisões de contexto invalidam votos/provas/pareceres aplicáveis. 002-003,010,012. |
| Quórum | 2 de 3 membros vigentes e zero contestações; não autoriza pagamento. 010 e handlers de sucessão. |
| Decisão | Parecer versionado guarda hashes de entrada/política e fundamentos assinados no ato; evidência nova pode invalidar opinião sem reescrever ato histórico. |
| Financeiro | Cotas e centavos inteiros; bruto=líquido+taxa; ordem única por claim; conservação por ativo, saldo não negativo e lançamentos exatos conferidos no commit. 004,006-007,011-012,016-018. |
| Destino | DIRECT adulto elegível; SUPERVISED segregado por representação vigente e provas; sem destino arbitrário. 012,016-018. |
| Atomicidade | Lock por workspace e revalidação de contexto; ordem/lote/lançamentos/recibo/evento no mesmo commit; rollback integral em erro. |
| Auditoria | Sequência/hash encadeado, fatos canônicos, head; runtime sem reescrita arbitrária; não prova contra DBA comprometido. |
| Documentos | Emissor persistente por workspace; prova sintética assinada, revisão independente e contexto; ato não reconstruído de estado atual. 019-022. |
| PDF | code único; bytes 100-131072, digest hex 64; origem exclusiva ato/evidência ou amostra pública; índice digest/workspace; cascade da fonte. 023-025. |
| Retenção | Expiração de workspace/sessão e purge por manutenção; preservar lease de âncora; sem dados reais. 008,015 e incrementos de FK. |

## Evolução e operação

- 001-004: núcleo; 005 privilégios; 006-008 integridade/funding/manutenção; 009 Solaris; 010-012 guardiões, autorização e representação; 013-015 âncora/retenção; 016-018 exatidão/conciliação/guard relacional; 019-022 documentos/emissor/gate/atos; 023-025 PDFs.
- Papéis de banco: runtime, manutenção e âncora distintos; scripts db/runtime-role.sql, maintenance-role.sql, anchor-role.sql. A API não pública blockchain; worker só usa a porta da âncora.
- Dossiê e uma projeção autorizada, não tabela ou workflow independente. Não duplicar dados historicos para a interface.
- A instalação limpa e replay 001-022 foram validados historicamente; schema 025 exige reexecucao no candidato. Não inferir numero de tabelas em banco ativo apenas pelo DDL.
- Referências: [arquitetura](ARCHITECTURE_CURRENT.md), [segurança V5](ENGINEERING_CONTRACT.md), [representação](ENGINEERING_CONTRACT.md), [PDF](DOCUMENT_INTEGRITY.md), [dossiê](DOCUMENT_INTEGRITY.md).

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
