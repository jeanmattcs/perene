# Perene — revisão de arquitetura e decisões V4

> Documento histórico de um baseline anterior. Para o estado vigente, consulte [o índice](README.md) e [a arquitetura atual](ARCHITECTURE_CURRENT.md).

Data: 28/11/2026 | Baseline f2f2e55 | Arquitetura implementada após migration 014.
Este documento consolida as decisões que a banca técnica pode questionar. Fontes internas: código, migrations, ALGORITHMS_ARCHITECTURE_V3, HUMAN_AUTHORIZATION_V1, SUPERVISED_REPRESENTATION_V1, ANCHOR_INTEGRATION_V1, JURY_RED_TEAM_V1. Diagramas: ARCHITECTURE_DIAGRAMS_V4.md. Resultados: BUILD_STATUS.md. Não confundir com arquitetura de produção financeira.

## Decisões e alternativas
| ADR | Decisão | Alternativa rejeitada | Justificativa e trade-off |
|---|---|---|---|
| A01 | Monólito modular com 4 projetos de núcleo e 1 worker | Microserviços por domínio | Transação única e operação barata; módulos compartilham processo/DB, não escalonam independentemente. |
| A02 | Domain/Application sem dependências externas, Infrastructure Npgsql, API compõe | CRUD genérico, ORM com abstrações extensivas | Regras puras, controle SQL e testes; handlers ainda têm orquestração/SQL e não são Clean Architecture integral. |
| A03 | PostgreSQL fonte de verdade; histórico append-only seletivo | Event sourcing integral ou blockchain como banco | Consistência forte e consultas diretas; necessidade de manter projeções e auditoria atômicas. |
| A04 | READ COMMITTED + workspace lock + recheck, leitura RepeatableRead onde necessário | SERIALIZABLE global ou lock distribuído | Corridas de um workspace serializadas, retry reduzido; contenda por família, não solução para milhares de eventos simultâneos. |
| A05 | Inteiros, bps, BigInteger intermediário, maior resto e ledger por ativo | Float, saldo sem contrapartida | Conservação, precisão e replay; arredondamento explicitamente documentado e entradas extras. |
| A06 | Política declarativa, versões vigentes, união de provas, interseção de ações, prazo máximo | LLM jurídico, código por país ou DSL arbitrária | Determinismo e explicabilidade; catálogo fictício, mudanças exigem revisão, digest global invalida casos não afetados. |
| A07 | Quatro olhos, cotação monotônica exata e consentimento | Autoexecução após parecer ou autorização ampla | Limita concentração de autoridade e ABA; mais etapa humana e reautorização após mudança. |
| A08 | Representação versionada e conta supervisionada segregada | Transferência direta ao representante | Proíbe apropriação pessoal, preserva histórico; não modela custódia legal real ou substituição após saída concluída. |
| A09 | Auditoria encadeada SHA-256 e checkpoint externo | Merkle tree, dados pessoais on-chain | Prefixos pequenos, sem PII publicado; O(n) para verificar, depende de referência confiável. |
| A10 | Outbox transacional, worker separado com role restrita e port IAnchorChain | RPC dentro de liquidação, chave na API, broker extra | Falhas externas não bloqueiam negócio, retry/lease e reconciliação; consistência eventual, requer operação e controle de nonce real futuro. |
| A11 | Projeção mínima audit_anchor_summary e estado histórico | Permitir API ler outbox/nonce ou consultar RPC a cada página | Estado de integração visível, sem expor segredos nem dependência de disponibilidade; não é comprovação ao vivo ou RLS. |
| A12 | SPA same-origin e jornadas preparadas por comandos reais | Vídeo estático, seed privilegiado ou microfrontends | Demo testável sem conta; sequência de setup não é transação global, chamadas numerosas, falha mostra estado parcial. |
| A13 | Rate limit IP agregado + workspace válido e anônimo | Cookie arbitrário como chave ou IP único 120/min | Equidade entre jurados; lookup por requisição e quotas por processo, não distribuídas. |
| A14 | Testes executáveis de arquitetura e formato sintático | Reescrever toda aplicação antes de entregar | Limites explícitos e regressão rápida; ainda não garante ausência de dependências semânticas ou acoplamento. |

## Algoritmos
Hamilton (O(n log n)): floor(U*bps/10000), distribuir restos por ordem decrescente e GUID determinístico. Conserva U e rejeita parcela zero.
Money: bruto=units*priceCents; penalidade half-up antes da carência; líquido=bruto-fee; rejeitar overflow, nenhum float. Ledger: zero por ativo e saldo não negativo, entries ordenadas (asset,code); portabilidade 2 lançamentos, resgate até 5. Aplicação + constraints diferidas; a transação é do chamador do use case.
Policy: selecionar versão efetiva máxima por data/versão, tratar desconhecida como REVIEW_REQUIRED e vedação como DENIED. Regras de representação aplicam-se na data do evento. O motor é determinístico; aprovação humana separada.
Consentimento: lock workspace -> recheck sessão -> contexto vigente -> quórum, prova, impedimento, janela -> aprovação/quote mais recente -> preço, termos, valores, autorização exata e identidade de destino -> ledger/audit/commit. Idempotência e uniqueness impedem execução repetida. Novo ordinal não depende de relógio.
Audit: canonical UTF-8 JSON version 1, SHA256(factsText), previous hash e seq; metadata das colunas comparada ao canonical, tolerância <=9 ticks pela precisão microsegundo do PostgreSQL. Verificador único ValidateEvent é usado por read model e worker. VerifyChain O(n) e memória O(1) excluindo entrada, worker materializa lista limitada 10000 e API retorna até 1000 eventos. Compromisso SHA256(domain||nonce32||seq uint64 BE||head32). A API não interpreta estado registrado CONFIRMED como prova pública atual.
Outbox: lease FOR UPDATE SKIP LOCKED, attempts 5, CAS token, reconciliação por membership/evento/recibo, profundidade local 2, recheck/reorg explícito. IAnchorChain é interface local estreita, não promete plug-and-play Sepolia: signer, raw tx persistida, nonce, pending mempool, pin bytecode, chain genesis, timeouts/cancelamento e finality real precisam ser especificados e testados antes da rede pública. O contrato atual e adapter são restritos a Anvil loopback.

## Clean code — auditoria e mudanças
Antes (f2f2e55): 32 arquivos C# de produção inventariados; SettlementEndpoints 20.837 bytes em 149 linhas, SuccessionEndpoints 19.171 em 119, RegistryEndpoints 13.428 em 117. Alta densidade de instruções por linha; duplicação de validação criptográfica, DTOs anônimos e JSX central grande. A métrica de linhas não mede complexidade ciclomática nem qualidade.
Nesta rodada: AuditPrefixVerifier.ValidateEvent é regra única; AuditReadStore e AnchorSummaryStore separam consulta e projeção; AuditEndpoints dedicado com sessão no snapshot; IAnchorChain desacopla cliente RPC do worker; frontend types/labels, BeneficiaryInbox, EvidencePanel e AnchorStatus separados; .editorconfig; normalização de 36 fontes C# via Roslyn SDK, comparação token a token e comentários antes/depois. Nenhum token alterado pela formatação. Teste architecture_boundaries.py inspeciona referências, ausência de packages no Domain/Application, restrição da API e projeção. Não é prova de toda semântica.
Depois: 36 fontes C#; SettlementEndpoints 326 linhas, SuccessionEndpoints 274, RegistryEndpoints 205. A formatação descompactou o código; SQL longos continuam visíveis e a responsabilidade lógica não diminui automaticamente. O frontend ganhou componentes separados, mas as telas centrais ainda exigem decomposição incremental.

Dívida residual: SettlementEndpoints e SuccessionEndpoints ainda combinam orquestração, SQL, autorização; mover por caso de uso de forma incremental somente com teste de contrato. Strings de estados/papéis espalhadas, sem tipos discriminados em toda solução. SQL inline e DTOs anônimos fora da auditoria; Sql.Cmd presume DBNull UUID e exige atenção em novas consultas. Frontend Succession e SettlementPanel ainda longos, refresh de múltiplos endpoints não é snapshot único; contratos TS duplicados em partes. Worker persiste e orquestra no mesmo AnchorStore, ainda não separa portas de repositório; IAnchorChain está local ao worker e não é arquitetura hexagonal integral. Gate de limites não faz análise de complexidade/cobertura.
Próxima extração recomendada: primeiro ValidContext/Approval/QuoteMatches e repositório de liquidação; manter lock e transação no mesmo use case. Depois read model unificado por perfil para reduzir requests; não alterar autorização. Extrair estados/roles para constantes/tipos e eliminar duplicação de DTOs. Priorizar deploy e piloto, não refatorar por estética. Não inventar framework ou generalizar sem caso de uso.

## Integrações e limites
Comunicação: convite fictício individual, expiração e sem revelar patrimônio antes de verificação; UI informa origem fictícia e que não há pagamento/carteira. Sem e-mail, busca de pessoas ou dados reais. Evidências: revisão explícita, fixtures e motivo de incompletude, aprovar incompleta desabilitado no UI e backend rejeita; nenhuma autenticidade jurídica real.
Blockchain: local end-to-end com summary na UI; sem transação pública, signer, daemon ou prova pública. Mercado secundário: contrato condicionado à interpretação oficial D06/D09; não criar ativo ou mercado arbitrário. Modo médio permite registro convencional. Não expandir para além do que pode demonstrar.
Produção: identidade, MFA, RLS ou isolamento físico, compliance jurídico, backups, TLS, proxy, observabilidade, limites por processo, retenção e teste carga ainda precisam validação. Nenhum dinheiro real, nenhum dado real, nenhuma IA no produto.


## Gates de qualidade

Prettier 3.6.2 (MIT, somente devDependency) fixado em lockfile, npm run format:check e build passaram; 17 arquivos de frontend formatados. publish-local.ps1 executa verificação de arquitetura, npm ci, format check e publicação Release; -IncludeLocalAnchor gera pacote local separado. Teste executável architecture_boundaries.py no runner. Ver BUILD_STATUS para evidência e ressalvas.
