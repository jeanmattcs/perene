# Perene — diagramas da arquitetura implementada

> Documento histórico de um baseline anterior. Para o estado vigente, consulte [o índice](README.md) e [a arquitetura atual](ARCHITECTURE_CURRENT.md).

Data: 28/11/2026. Escopo: simulador D06 local, schema 014, .NET 10, React, PostgreSQL, EVM local. Diagramas Mermaid editáveis no Git. Linhas contínuas representam dependências implementadas; tracejadas indicam futuro ou dependência externa. Não representam produção financeira ou Sepolia publicada.

## 1. C4 — contexto
```mermaid
flowchart LR
 T[Titular fictício] --> P[Perene]
 B[Beneficiário ou representante] --> P
 G[Pessoa de confiança] --> P
 O[Assessor e operador documental] --> P
 F[Autorizador financeiro] --> P
 P --> D[(Registro, pareceres, ledger e auditoria)]
 P -. validação jurídica real fora do escopo .-> H[Instituição autorizada]
 P -. sem movimentação real .-> R[Custodiante ou banco]
```
Todos os papéis são personagens da mesma demo, com sessões rotacionadas; não há IAM institucional nem contato externo real.

## 2. C4 — containers e fronteiras de confiança
```mermaid
flowchart LR
 subgraph Client[Cliente sem confiança]
  SPA[React e TypeScript]
 end
 subgraph Core[Processo ASP.NET Core]
  HTTP[Middleware: origem, sessão, rate limit, CSRF nos comandos]
  API[Endpoints de negócio]
  HTTP --> API
 end
 subgraph DB[PostgreSQL 17]
  BUSINESS[(Registro, evidências, políticas, autorizações, ledger)]
  AUDIT[(Audit event)]
  OUTBOX[(Checkpoint e outbox)]
  VIEW[View audit_anchor_summary]
  OUTBOX --> VIEW
 end
 subgraph Worker[Processo separado]
  CLI[Perene.Anchor CLI]
  ADAPTER[LocalRpc : IAnchorChain]
  CLI --> ADAPTER
 end
 EVM[Anvil local: contrato Solidity]
 SPA -->|HTTP same-origin| HTTP
 API -->|role perene_runtime| BUSINESS
 API --> AUDIT
 API -->|leitura resumida| VIEW
 CLI -->|role perene_anchor| AUDIT
 CLI --> OUTBOX
 ADAPTER -->|RPC loopback| EVM
 EVM -. futuro signer e RPC validados .-> SEP[Sepolia pública]
```
API não publica transação e não lê nonce/outbox bruto. Worker não altera saldo nem ordem. Separação por role reduz privilégio, não protege contra administrador comprometido. View tem filtro na aplicação pelo workspace autenticado; não é RLS.

## 3. Componentes e dependências de compilação
```mermaid
flowchart TD
 API[Perene.Api: HTTP, autorização, transações] --> APP[Perene.Application: Preflight, CaseProgress, SettlementPlan e use case]
 API --> INFRA[Perene.Infrastructure: Npgsql, stores, writer]
 API --> DOMAIN[Perene.Domain: valores, alocação, políticas, hashes]
 INFRA --> APP
 INFRA --> DOMAIN
 APP --> DOMAIN
 ANCHOR[Perene.Anchor: outbox e worker] --> INFRA
 ANCHOR --> PORT[IAnchorChain: port local]
 LOCAL[LocalRpc] -. implementa .-> PORT
 WRITER[SettlementWriter] -. implementa .-> IWRITER[ISettlementWriter]
 APP --> IWRITER
```
As setas são referências diretas de projeto ou uso de interface. Anchor usa Domain transitivamente por Infrastructure. Domain/Application não dependem de ASP.NET, PostgreSQL ou HTTP. O orquestrador de alguns casos de uso ainda está nos handlers; não declarar Clean Architecture integral.

## 4. Sequência — liquidação com quatro olhos
```mermaid
sequenceDiagram
 participant O as Operador documental
 participant B as Beneficiário ou representante
 participant F as Autorizador financeiro
 participant API as API
 participant DB as PostgreSQL
 O->>API: Revisão de evidências, parecer e janela
 B->>API: Escolha permitida
 O->>API: Revisão institucional após prazo
 B->>API: Solicitar cotação
 API->>DB: Lock workspace, contexto, termos, preço, ordinal
 DB-->>API: Cotação vinculada à revisão
 F->>API: Autorizar cotação exata
 API->>DB: Revalidar papel, contexto, versão, valor e destino
 B->>API: Confirmar quoteId e idempotencyKey
 API->>DB: BEGIN e lock workspace, revalidar sessão
 API->>DB: Revalidar bloqueios, prazo, parecer, quote, autorização, preço e destino
 alt Condições válidas
  API->>DB: Débitos/créditos, ordem, lote, entradas, claim, audit
  API->>DB: COMMIT com constraints diferidas
  DB-->>B: Comprovante via API
 else Divergência, saldo insuficiente ou falha
  API->>DB: ROLLBACK
  API-->>B: Recusa explicável
 end
```
A aprovação do autorizador não executa a saída. O consentimento é separado. A operação usa apenas valores e destinos calculados no servidor.

## 5. Modelo lógico — relacionamentos principais
```mermaid
erDiagram
 WORKSPACE ||--o{ ACTOR : contains
 WORKSPACE ||--o{ DEMO_SESSION : contains
 WORKSPACE ||--|| POSITION : owns
 POSITION ||--o{ INSTRUCTION : versions
 INSTRUCTION ||--o{ ALLOCATION : allocates
 INSTRUCTION ||--o{ GUARDIAN_MEMBER : assigns
 INSTRUCTION ||--o| SUCCESSION_CASE : freezes
 SUCCESSION_CASE ||--o{ CLAIM : contains
 SUCCESSION_CASE ||--o{ CASE_GUARDIAN_SET : versions
 CASE_GUARDIAN_SET ||--o{ CASE_GUARDIAN_MEMBER : contains
 SUCCESSION_CASE ||--o{ ATTESTATION : receives
 SUCCESSION_CASE ||--o{ DISPUTE : blocks
 CLAIM ||--o{ INVITATION : receives
 CLAIM ||--o{ EVIDENCE : requires
 CLAIM ||--o{ REPRESENTATION : versions
 CLAIM ||--o{ OPINION : reviews
 CLAIM ||--o{ CONTEST_WINDOW : opens
 CLAIM ||--o{ APPROVAL : reviews
 APPROVAL ||--o{ QUOTE : prices
 QUOTE ||--o| QUOTE_AUTHORIZATION : authorizes
 QUOTE ||--o| SETTLEMENT_ORDER : executes
 SETTLEMENT_ORDER ||--|| LEDGER_BATCH : records
 LEDGER_BATCH ||--o{ LEDGER_ENTRY : contains
 WORKSPACE ||--o{ ACCOUNT : owns
 ACCOUNT ||--o{ LEDGER_ENTRY : posts
 WORKSPACE ||--o{ AUDIT_EVENT : records
 WORKSPACE ||--o{ AUDIT_CHECKPOINT : captures
 AUDIT_CHECKPOINT ||--|| AUDIT_ANCHOR_OUTBOX : schedules
```
Visão conceitual, não DDL completo: evidências compartilhadas também referenciam caso sem claim; regras de políticas e termos/preço são tabelas versionadas adicionais. FKs compostas preservam workspace, unicidade e revisões; fonte de verdade = db/001–014.

## 6. Estado — projeção do caso e execução individual
```mermaid
flowchart TD
 R[REPORTED] --> E[EVIDENCE_REVIEW]
 E --> G[GUARDIAN_REVIEW]
 G --> P[POLICY_REVIEW]
 P --> W[CONTEST_WINDOW]
 W --> A[READY: revisão preliminar concluída]
 A --> Q[Cotação e autorização independente]
 Q --> X[Execução individual]
 X --> PAR[PARTIALLY_SETTLED]
 X --> ALL[SETTLED]
 PAR --> X
 E -. novas provas .-> E
 P -. revisão invalidada .-> E
 W -. nova evidência ou política .-> P
 A -. contexto mudou .-> P
 Q -. preço, cotação ou contexto mudou .-> P
 P --> H[ON_HOLD: disputa]
 W --> H
 A --> H
 Q --> H
 H -. resolução e nova análise .-> P
 PAR -. disputa pendente .-> H
 R -. revogação .-> V[REVOKED]
 Q -. revogação .-> V
 PAR -. revogação .-> V
```
Não é uma FSM de transições lineares persistidas: CaseProgress é projeção de predicados, com precedência REVOKED > SETTLED > ON_HOLD > PARTIALLY_SETTLED > estado base > READY/CONTEST_WINDOW. Cotação/autorização são estados de claim, não do caso inteiro. Bloqueios protegem apenas saídas pendentes; recibos anteriores são preservados.

## 7. Sequência — âncora externa local
```mermaid
sequenceDiagram
 participant C as CLI interna
 participant D as PostgreSQL
 participant W as Worker
 participant E as Anvil
 participant U as Titular
 C->>D: Lock workspace e captura prefixo válido
 C->>D: INSERT checkpoint e outbox na mesma transação
 W->>D: Lease SKIP LOCKED, commit
 W->>E: Consultar evento e membership
 alt Sem compromisso
  W->>E: publish(commitment)
 end
 W->>E: Verificar recibo, input, evento, bloco, membership
 W->>D: Atualizar status via CAS de lease
 U->>D: Leitura via API e view resumida
 Note over U,D: Estado registrado local, não verificação ao vivo
 alt RPC indisponível
  W->>D: Retry limitado ou FAILED
 end
```
Recheck explícito revalida referência confirmada e pode rebaixá-la. API não possui chave. Somente compromisso SHA-256 de 32 bytes on-chain; nonce fica na base. Anvil é laboratório efêmero e não constitui prova pública.

## 8. Implantação — real versus planejada
```mermaid
flowchart TD
 subgraph Now[Ambiente local comprovado]
  B[Navegador] --> A[API 127.0.0.1:5080]
  A --> D[(Postgres em Docker 127.0.0.1:55432)]
  W[CLI Anchor] --> D
  W --> E[Anvil loopback: efêmero nos testes]
 end
 subgraph Target[Alvo não certificado]
  I[Internet] --> HTTPS[Proxy HTTPS com origem confiável]
  HTTPS --> APP[API e SPA Release]
  APP --> PG[(PostgreSQL privado)]
  S[Worker supervisionado e signer] --> PG
  S -. RPC autorizado .-> PUB[Sepolia pública]
  JOB[Manutenção e backups] --> PG
 end
```
Nenhum serviço local foi exposto como demo pública. Target precisa validar proxy, TLS, volumes, backup/restore, monitoramento, retenção, licenças, rede e autorização de deploy.
