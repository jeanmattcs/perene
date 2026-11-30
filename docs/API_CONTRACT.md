# Contrato da API v1 - referência de engenharia

Revisão 30/11/2026. Escopo: simulador D-6, código local observado, schema 025. Este documento descreve a interface implementada, não uma API pública estável, OpenAPI completo ou certificação. Os handlers, DTOs C# e testes prevalecem em divergências. Os campos de resposta abaixo são os principais, não uma lista exaustiva de cada DTO aninhado.

## Convenções e autorização

- Base /api/v1, JSON camelCase; IDs UUID; datas ISO 8601, valores em centavos inteiros e cotas inteiras. Registro usa priceCents/valueCents como strings; não assumir o mesmo tipo em todas as respostas.
- Cookie HttpOnly perene_demo, SameSite Strict e Secure conforme ambiente; sessão de oito horas. POST de mutação exige X-Perene-CSRF da sessão vigente, exceto criação inicial; verificação pública de PDF não altera estado de negócio. Rotação de personagem retorna novo CSRF. Não é autenticação real: personagens sintéticos do workspace.
- Toda permissão abaixo depende também de workspace, vínculo, revisão, estado, validade, propriedade e/ou segregação. UUID não é credencial. Leitura de opinião, atos, evidências e saldos é projetada conforme perfil; campos podem estar ausentes/nulos. Não usar o frontend como barreira de segurança.
- Respostas: 200 sucesso, 201 criação, 400 formato inválido, 401 sessão ausente/inválida, 403 CSRF/perfil, 404 recurso indisponível (inclusive acesso negado em certas rotas), 409 conflito/estado/revisão, 422 entrada/regra inválida, 429 quota, 503 indisponibilidade. Error produz code/message/requestId; Err produz code/message. Erros de framework podem variar. 429 respeitar Retry-After; não repetir mutações em falha de rede ou 5xx sem reconciliar estado. Idempotência de execute é explícita.
- GET de PDF pode registrar bytes na primeira consulta autorizada. Não é mutação de decisão financeira. GETs de consulta restantes não concedem poder de comando.

H=HOLDER, A=ADVISOR, O=OPERATOR, B=BENEFICIARY, G=GUARDIAN, R=REPRESENTATIVE, F=FINANCIAL_AUTHORIZER. 'Sessão/projeção' indica filtro contextual no handler, não acesso irrestrito. '-' em entrada significa sem corpo de negócio.

## Rotas

| Método e caminho (base /api/v1) | Perfil / condição | Corpo JSON (campos) | Sucesso / resposta principal |
| --- | --- | --- | --- |
| GET /demo/session | H | - | 200 scenario, positionId, csrfToken |
| POST /demo/sessions | Público | scenario (A/B) | 201 scenario, positionId, csrfToken; cookie |
| GET /demo/context | Sessão | - | 200 actorId, role, scenario, positionId condicional, csrfToken, actors |
| POST /demo/role | Sessão, mesmo workspace | actorId | 200 actorId, role, csrfToken |
| POST /demo/reset | Sessão | - | 200 reset; revoga sessões e expira workspace |
| POST /demo/clock | O | step (DAY/FIVE_MINUTES/NEXT_WINDOW) | 200 now (relógio fictício) |
| GET /positions/{id:guid} | H titular | - | 200 id,name,units,priceCents,valueCents,version,people,history |
| POST /positions/{id:guid}/instructions | H titular | expectedVersion, allocations [{beneficiaryId,basisPoints}], guardianIds, text | 201 id,version,auditSequence,auditHash |
| GET /positions/{id:guid}/preflight | H/A | - | 200 preflight do registro, pendências |
| GET /positions/{id:guid}/audit | H titular | - | 200 trilha autorizada |
| POST /cases | O/A | positionId, expectedVersion, eventFixture=DEATH_REPORTED | 201 id,state=REPORTED |
| GET /succession | Sessão/projeção | - | 200 caseId,role,state,version,sharedRevision,claims,evidence,invitations,dossier (conforme estado/perfil) |
| POST /cases/{id:guid}/invitations | O | claimId, channel (default DEMO_INBOX) | 201 sent,channel,reason se contato desatualizado |
| POST /invitations/claim | B destinatário | invitationId | 200 claimId,state=CLAIMED |
| POST /cases/{id:guid}/evidence | O/A para DEATH; B próprio/R vinculado para provas individuais | claimId nullable,kind,fixtureId | 201 id,status=PENDING,validationCodes,documentDigest |
| POST /evidence/{id:guid}/review | O independente | decision (APPROVED/REJECTED), reason opcional | 200 id,status |
| GET /evidence/{id:guid}/document | Sessão/projeção autorizada | - | 200 documento estruturado e metadados |
| POST /cases/{id:guid}/attestations | G vigente | expectedSharedRevision,decision (CONFIRM/CONTEST) | 200 confirmations,contests,quorum |
| GET /cases/{id:guid}/guardians | H/O/A | - | 200 version,members,sharedRevision |
| POST /cases/{id:guid}/guardians/replace | O | removedActorId,expectedSharedRevision,fixture=VALID_REPLACEMENT_FIXTURE | 201 version,replacementActorId,requiresNewQuorum |
| POST /cases/{id:guid}/opinions | O | expectedVersion | 201 opinions |
| GET /cases/{id:guid}/opinions | H/O/A/F; B próprio/R vinculado; filtros no handler | - | 200 opinions |
| GET /claims/{id:guid}/representation | H/O/A/B próprio/R vigente | - | 200 minor,version,representativeId,destinationId |
| POST /claims/{id:guid}/representation | A | expectedVersion,fixture (VALID_LINK_FIXTURE/WITHDRAW_LINK_FIXTURE) | 201 id,version,representativeId,requiresNewReview |
| GET /cases/{id:guid}/settlement | Sessão/projeção | - | 200 now,revoked,contests,claims,balances |
| POST /cases/{id:guid}/windows | O | claimId,opinionId | 201 id,closesAt |
| POST /claims/{id:guid}/choice | B próprio/R vigente elegível | action (PORTABILITY/REDEMPTION) | 201 id,action |
| POST /claims/{id:guid}/approve | O | - | 200 id,expiresAt |
| POST /claims/{id:guid}/quotes | B próprio/R vigente elegível | - | 201 id,action,units,grossCents,feeCents,netCents,expiresAt,destinationKind,destinationId |
| GET /claims/{id:guid}/quotes/current | B próprio/R vigente/F | - | 200 quote ou null; inclui destino, termos, preço e authorized |
| POST /quotes/{id:guid}/authorize | F independente | - | 200 id,authorized,replayed |
| POST /claims/{id:guid}/execute | B próprio/R vigente elegível | quoteId,idempotencyKey | 201 id,action,replayed=false; 200 replay válido |
| POST /cases/{id:guid}/disputes | H/B próprio/G vigente | reason | 201 id |
| POST /cases/{id:guid}/resolve | O | fixture=VALID_RESOLUTION_FIXTURE | 200 resolved,requiresNewQuorum |
| POST /cases/{id:guid}/revoke | H | - | 200 revoked |
| GET /acts | Sessão/projeção | - | 200 acts,simulation |
| GET /acts/{id:guid} | Sessão/projeção | - | 200 detalhe assinado e verificação |
| GET /verification/demo | Público | - | 200 payload,signature,digest,publicKey,tamperedPayload,scope |
| GET /verification/sample/{variant} | Público, original/altered | - | 200 application/pdf |
| GET /acts/{id:guid}/pdf | Sessão/ato autorizado e íntegro | - | 200 application/pdf |
| GET /evidence/{id:guid}/pdf | Sessão/evidência autorizada | - | 200 application/pdf |
| POST /verification/pdf | Público para amostra; sessão/projeção para registros privados | code UUID opcional,digest SHA-256 hex minúsculo 64 | 200 status,simulation,state quando aplicável |
| GET /livez | Público, fora da base /api/v1 | - | 200 status |
| GET /healthz | Público, fora da base /api/v1 | - | 200 readiness; 503 indisponível |

## Sequências e invariantes

- Registro: exatamente três guardiões distintos; alocação em basisPoints soma 10000. O caso referencia a instrução vigente no momento do evento; versionamento e revisão impedem uso de contexto obsoleto.
- Evidência: tipo DEATH sem claim; IDENTITY/DOCUMENT/RESIDENCE/REPRESENTATION/SUPERVISED_ACCOUNT sujeitos a vínculo e fixture. Revisão independente e estado PENDING; aprovação exige fonte válida. Substituição invalida o contexto dependente.
- Parecer: ELIGIBLE, REVIEW_REQUIRED, DENIED; depende de evidências, jurisdição fictícia, idade, revisões e quórum. Quórum exige 2 confirmações distintas e zero contestações. Voto não autoriza dinheiro.
- Recebimento: parecer vigente -> janela -> escolha -> revisão institucional -> cotação exata -> autorização F -> confirmação B/R. Mudança de contexto invalida a autorização. Repetir idempotencyKey com mesma operação retorna replay; outra operação conflita. Destino DIRECT adulto ou SUPERVISED com representante e provas vigentes.
- PDF: resultado MATCH, DIFFERENT, UNKNOWN, SUPERSEDED, REVOKED, HISTORICAL, SOURCE_INVALID, REJECTED, PENDING_REVIEW, EVIDENCE_APPROVED ou REGISTRY_UNAVAILABLE. UNKNOWN também protege recurso privado sem acesso. Digest prova igualdade de bytes, não validade jurídica. Nenhum upload de bytes exigido para verificação.

## Fontes e verificação

Handlers em src/Perene.Api/Endpoints, Program.cs e HttpSupport.cs; DTOs/projeções nos módulos Domain/Infrastructure; testes de autorização, concorrência e fluxo em tests. O catálogo gerado abaixo é verificável por scripts/documentation_inventory.py. A matriz de regras e respostas é uma síntese manual, não geração OpenAPI. Mudanças de semântica exigem revisão humana do contrato.

## Catalogo gerado automaticamente

MapGet/Post/Put/Patch/Delete literais; fallback excluido. Linhas referem-se ao checkout atual.

| Rota | Fonte |
| --- | --- |
| GET /acts | [src/Perene.Api/Endpoints/CartorioEndpoints.cs:9](../src/Perene.Api/Endpoints/CartorioEndpoints.cs#L9) |
| GET /acts/{id:guid} | [src/Perene.Api/Endpoints/CartorioEndpoints.cs:10](../src/Perene.Api/Endpoints/CartorioEndpoints.cs#L10) |
| GET /acts/{id:guid}/pdf | [src/Perene.Api/Endpoints/PdfVerificationEndpoints.cs:10](../src/Perene.Api/Endpoints/PdfVerificationEndpoints.cs#L10) |
| GET /cases/{id:guid}/guardians | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:189](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L189) |
| GET /cases/{id:guid}/opinions | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:188](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L188) |
| GET /cases/{id:guid}/settlement | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:22](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L22) |
| GET /claims/{id:guid}/quotes/current | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:29](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L29) |
| GET /claims/{id:guid}/representation | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:191](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L191) |
| GET /demo/context | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:24](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L24) |
| GET /demo/session | [src/Perene.Api/Endpoints/RegistryEndpoints.cs:61](../src/Perene.Api/Endpoints/RegistryEndpoints.cs#L61) |
| GET /evidence/{id:guid}/document | [src/Perene.Api/Endpoints/DocumentEndpoints.cs:7](../src/Perene.Api/Endpoints/DocumentEndpoints.cs#L7) |
| GET /evidence/{id:guid}/pdf | [src/Perene.Api/Endpoints/PdfVerificationEndpoints.cs:11](../src/Perene.Api/Endpoints/PdfVerificationEndpoints.cs#L11) |
| GET /healthz | [src/Perene.Api/Program.cs:85](../src/Perene.Api/Program.cs#L85) |
| GET /livez | [src/Perene.Api/Program.cs:84](../src/Perene.Api/Program.cs#L84) |
| GET /positions/{id:guid} | [src/Perene.Api/Endpoints/RegistryEndpoints.cs:67](../src/Perene.Api/Endpoints/RegistryEndpoints.cs#L67) |
| GET /positions/{id:guid}/audit | [src/Perene.Api/Endpoints/AuditEndpoints.cs:7](../src/Perene.Api/Endpoints/AuditEndpoints.cs#L7) |
| GET /positions/{id:guid}/preflight | [src/Perene.Api/Endpoints/PreflightEndpoints.cs:10](../src/Perene.Api/Endpoints/PreflightEndpoints.cs#L10) |
| GET /succession | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:111](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L111) |
| GET /verification/demo | [src/Perene.Api/Endpoints/CartorioEndpoints.cs:11](../src/Perene.Api/Endpoints/CartorioEndpoints.cs#L11) |
| GET /verification/sample/{variant} | [src/Perene.Api/Endpoints/PdfVerificationEndpoints.cs:9](../src/Perene.Api/Endpoints/PdfVerificationEndpoints.cs#L9) |
| POST /cases | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:63](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L63) |
| POST /cases/{id:guid}/attestations | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:186](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L186) |
| POST /cases/{id:guid}/disputes | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:30](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L30) |
| POST /cases/{id:guid}/evidence | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:184](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L184) |
| POST /cases/{id:guid}/guardians/replace | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:190](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L190) |
| POST /cases/{id:guid}/invitations | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:182](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L182) |
| POST /cases/{id:guid}/opinions | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:187](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L187) |
| POST /cases/{id:guid}/resolve | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:31](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L31) |
| POST /cases/{id:guid}/revoke | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:32](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L32) |
| POST /cases/{id:guid}/windows | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:23](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L23) |
| POST /claims/{id:guid}/approve | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:25](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L25) |
| POST /claims/{id:guid}/choice | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:24](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L24) |
| POST /claims/{id:guid}/execute | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:27](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L27) |
| POST /claims/{id:guid}/quotes | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:26](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L26) |
| POST /claims/{id:guid}/representation | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:192](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L192) |
| POST /demo/clock | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:33](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L33) |
| POST /demo/reset | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:194](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L194) |
| POST /demo/role | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:42](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L42) |
| POST /demo/sessions | [src/Perene.Api/Endpoints/RegistryEndpoints.cs:13](../src/Perene.Api/Endpoints/RegistryEndpoints.cs#L13) |
| POST /evidence/{id:guid}/review | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:185](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L185) |
| POST /invitations/claim | [src/Perene.Api/Endpoints/SuccessionEndpoints.cs:183](../src/Perene.Api/Endpoints/SuccessionEndpoints.cs#L183) |
| POST /positions/{id:guid}/instructions | [src/Perene.Api/Endpoints/RegistryEndpoints.cs:124](../src/Perene.Api/Endpoints/RegistryEndpoints.cs#L124) |
| POST /quotes/{id:guid}/authorize | [src/Perene.Api/Endpoints/SettlementEndpoints.cs:28](../src/Perene.Api/Endpoints/SettlementEndpoints.cs#L28) |
| POST /verification/pdf | [src/Perene.Api/Endpoints/PdfVerificationEndpoints.cs:12](../src/Perene.Api/Endpoints/PdfVerificationEndpoints.cs#L12) |
