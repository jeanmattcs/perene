> Registro histórico. Não descreve a versão vigente. Consulte [o índice atual](README.md).

# Arquitetura vigente — Perene (.NET 10)
Data: 28/11/2026. Refatoração sobre baseline Git 97ae2bc. Monólito modular, um processo ASP.NET Core e um PostgreSQL; dados e regras fictícios; sem IA no runtime. Preserva API v1 e jornadas existentes. Este arquivo descreve a implementação, não uma arquitetura idealizada.

## Dependências de código
- Perene.Domain: regras de alocação, Money, FinancialTerms, políticas, estado elementar e hash. Sem HTTP/Npgsql.
- Perene.Application -> Domain: CaseProgress, SettlementPlan, SettlementExecution, ISettlementWriter. Execução de liquidação recebe contexto autorizado e opera por porta, sem HTTP ou Npgsql. O chamador é responsável por abrir a transação, validar contexto sob lock, e fazer commit somente com ordem retornada.
- Perene.Infrastructure -> Domain/Application: Sql, SessionStore, AuditStore, FinancialStore, LedgerStore e SettlementWriter. Adaptador Npgsql implementa persistência transacional.
- Perene.Api -> Application/Infrastructure/Domain: composição, middleware, contratos, rotas por contexto. RegistryEndpoints separado; SuccessionEndpoints, EvidenceEndpoints, PolicyEndpoints, ContestEndpoints e SettlementEndpoints divididos em arquivos. Ainda há orquestração e SQL nos handlers de registro, evidências, políticas e autorização; as partial classes compartilham helpers. Não declarar Clean Architecture integral ou limites de módulos totalmente independentes.
- SPA estática React/TypeScript: features/registry e features/succession, api/client.ts compartilhado. Um bundle e uma origem; sem novo framework.

## Consistência
READ COMMITTED e lock de workspace, revalidação de sessão após espera, posição e contas sob protocolo de lock. SessionStore usa clock_timestamp para expiração. Auditoria única via AuditStore; ações, saldo, lote, ordem e estado no mesmo commit. Termos versionados: DEMO v1, USD, carência 180 dias, penalidade 500 bps; aquisição fictícia 2026-08-30. Cotação contém referência de termos e versão de preço; preço que volta ao valor anterior não recupera cotação antiga. Versões append-only para runtime. Migration 006 preserva cotações antigas (sem referência histórica inventada); cotações antigas não executadas precisam ser reemitidas. Migration 007 cria reserva inicial em fixtures sem ordens; novas sessões semeiam contas no mesmo commit do registro. Sem criação tardia de caixa em execução. Migration 008 exige lote por ordem; constraints diferidas rejeitam lote vazio ou desequilibrado por ativo. Não equivale a imunidade contra administrador nem a conciliação independente de todos os caminhos futuros.

## Projeções e operação
CaseProgress distingue janela e saída autorizada; disputa precede parcial, revogação congela restante, finalizado bloqueia alteração de provas, votos e parecer. Histórico de instruções limitado a 30, carregamento das alocações e guardiões em duas consultas em lote, sem N+1 nesse trecho. CSP same-origin, inline style attributes permitidos para barra existente, proxy opcional ReverseProxy:TrustedIp (IP explícito, um hop) e HSTS fora de Development. Proxy real/HTTPS ainda não exercitados. TTL administrativo: cleanup-expired.ps1 é dry-run sem -Apply; execução explícita remove apenas workspaces fictícios expirados há mais de 24h, lotes limitados, com lock skip-locked. Não programado automaticamente. Runtime não executa manutenção nem modifica termos/preços diretamente.

## Build
global.json fixa 10.0.404, cinco packages.lock.json, npm lockfile; dev-env.ps1 resolve SDK/caches via PERENE_DEV_HOME, DOTNET_ROOT ou instalação adjacente/PATH; scripts Windows. publish-local.ps1 restaura locked-mode, npm ci, TypeScript/Vite, dotnet publish Release; saída local-data/publish ignorada pelo Git. Ambiente de teste local PostgreSQL 17.11, schema 26 tabelas, migrations 001-008 (002-008 registradas). Fresh schema e reaplicação em banco descartável testados; não é deploy Linux/VPS nem prova de build bit-a-bit independente.

## Limites
P0 para piloto fictício local, não produção. Sem implementação de IA, âncora, mercado ou preflight P1. Nenhum usuário humano medido. Falta deploy real, revisão de termos/licenças/admissibilidade, política de retenção automatizada em produção, ensaio de carga sustentada, revisão completa de segurança. A extração restante dos handlers pode ser incremental; evitar criar microserviços, mensageria ou frameworks para isso.


## Evolução P1 local

Migrations 009/010, 28 tabelas: Solaris declarativa, Preflight read-only, composição de guardiões versionada com autorização fictícia revisada. Primitivas de compromisso e verificação de prefixo sem RPC; contrato Solidity candidato não compilado/publicado. Ver ALGORITHMS_ARCHITECTURE_V3.md e BUILD_STATUS.md. Sem execução supervisionada, mercado ou redesign integral.


## Segregação da autorização financeira

Migration 011, perfil FINANCIAL_AUTHORIZER separado e quote_authorization por cotação. A revisão documental e a autorização exata não executam a operação; beneficiário confirma e o motor revalida sob lock. Provas autoaprovadas históricas não são válidas para novas operações. Ver HUMAN_AUTHORIZATION_V1.md. Simulador local, não autenticação real.


## Representação supervisionada

Migration 012, representação imutável por versão e claim, aprovação vinculada ao destino supervisionado, ledger por conta segregada. Cotação monotônica por claim. A representação simples não supervisionada segue fora do escopo. Ver SUPERVISED_REPRESENTATION_V1.md. Contrato Solidity compilado e certificado em EVM local, sem publicação pública nem outbox.


## Âncora EVM local e demo guiada

Migration 013, 32 tabelas; role perene_anchor isolada, captura/outbox, CLI worker local e verificação de recibo/reorg. Não Sepolia pública, não daemon ou signer externo. Projeção de representação em lote no snapshot, cancelamento de consultas auxiliares na troca de perfil, trilha humana com atores/UTC e divergência explícita. Rate limiter agregado IP 600/min + workspace válido 150/min + anônimo IP 120/min, criação 6/10min; processo local. Ver ANCHOR_INTEGRATION_V1.md e JURY_RED_TEAM_V1.md.


## Revisão V4

Migration 014, 32 tabelas e 1 view resumida de âncora local. AuditReadStore e AuditEndpoints dedicados, regra criptográfica compartilhada e port IAnchorChain. Frontend dividido e formatado, guard de dependências executável. A arquitetura de produção integral ainda não está certificada; ver ARCHITECTURE_REVIEW_V4.md e ARCHITECTURE_DIAGRAMS_V4.md.


## Backend V5

Schema 018, constraints de plano exato, conciliação e contexto relacional vigente; QuoteStore/QuoteIntegrity/ClaimVisibility isolados. Ver BACKEND_SECURITY_V5.md para ADR A15–A17, algoritmos, limites e dívida residual. Nenhuma mudança de frontend nesta rodada.

## Operational boundaries (V6)

SafeRequestTelemetry logs only route templates, allowlisted methods, status, duration and server request identifiers. Infrastructure ServiceReadiness separates process liveness from schema compatibility; session context uses RepeatableRead. Delivery lab rotates logs at 10m x3 per container. See BACKEND_SECURITY_V6.md for ADRs, tests and residual risks.

## Cartorio V1
[CARTORIO_PRODUCT_V1.md](CARTORIO_PRODUCT_V1.md) descreve Domain DocumentRules, Application DossierProjection, Infrastructure DocumentStore/DocumentActStore/CartorioReadStore e API/SPA. As migrations 019-022 preservam o monolito e o commit atomico de auditoria/ato; emissor por workspace e verificacao no navegador. ADR A21-A25 e limites no documento.

Quota atual de criação: token bucket por IP, capacidade 12, reposição 1/min, sem fila; substitui 6/10min. Preparação guiada usa Retry-After com espera limitada e preserva comandos já confirmados. Demais limites inalterados.
