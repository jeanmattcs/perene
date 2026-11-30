# Contrato da API v1 - referencia de engenharia

Revisao 30/11/2026. Escopo: simulador D-6, codigo local observado, schema 025. Este documento descreve a interface implementada, nao uma API publica estavel, OpenAPI completo ou certificacao. Os handlers, DTOs C# e testes prevalecem em divergencias. Os campos de resposta abaixo sao os principais, nao uma lista exaustiva de cada DTO aninhado.

## Convencoes e autorizacao

- Base /api/v1, JSON camelCase; IDs UUID; datas ISO 8601, valores em centavos inteiros e cotas inteiras. Registro usa priceCents/valueCents como strings; nao assumir o mesmo tipo em todas as respostas.
- Cookie HttpOnly perene_demo, SameSite Strict e Secure conforme ambiente; sessao de oito horas. POST de mutacao exige X-Perene-CSRF da sessao vigente, exceto criacao inicial; verificacao publica de PDF nao altera estado de negocio. Rotacao de personagem retorna novo CSRF. Nao e autenticacao real: personagens sinteticos do workspace.
- Toda permissao abaixo depende tambem de workspace, vinculo, revisao, estado, validade, propriedade e/ou segregacao. UUID nao e credencial. Leitura de opiniao, atos, evidencias e saldos e projetada conforme perfil; campos podem estar ausentes/nulos. Nao usar o frontend como barreira de seguranca.
- Respostas: 200 sucesso, 201 criacao, 400 formato invalido, 401 sessao ausente/invalida, 403 CSRF/perfil, 404 recurso indisponivel (inclusive acesso negado em certas rotas), 409 conflito/estado/revisao, 422 entrada/regra invalida, 429 quota, 503 indisponibilidade. Error produz code/message/requestId; Err produz code/message. Erros de framework podem variar. 429 respeitar Retry-After; nao repetir mutacoes em falha de rede ou 5xx sem reconciliar estado. Idempotencia de execute e explicita.
- GET de PDF pode registrar bytes na primeira consulta autorizada. Nao e mutacao de decisao financeira. GETs de consulta restantes nao concedem poder de comando.

H=HOLDER, A=ADVISOR, O=OPERATOR, B=BENEFICIARY, G=GUARDIAN, R=REPRESENTATIVE, F=FINANCIAL_AUTHORIZER. 'Sessao/projecao' indica filtro contextual no handler, nao acesso irrestrito. '-' em entrada significa sem corpo de negocio.

## Rotas

| Metodo e caminho (base /api/v1) | Perfil / condicao | Corpo JSON (campos) | Sucesso / resposta principal |
| --- | --- | --- | --- |
| GET /demo/session | H | - | 200 scenario, positionId, csrfToken |
| POST /demo/sessions | Publico | scenario (A/B) | 201 scenario, positionId, csrfToken; cookie |
| GET /demo/context | Sessao | - | 200 actorId, role, scenario, positionId condicional, csrfToken, actors |
| POST /demo/role | Sessao, mesmo workspace | actorId | 200 actorId, role, csrfToken |
| POST /demo/reset | Sessao | - | 200 reset; revoga sessoes e expira workspace |
| POST /demo/clock | O | step (DAY/FIVE_MINUTES/NEXT_WINDOW) | 200 now (relogio ficticio) |
| GET /positions/{id:guid} | H titular | - | 200 id,name,units,priceCents,valueCents,version,people,history |
| POST /positions/{id:guid}/instructions | H titular | expectedVersion, allocations [{beneficiaryId,basisPoints}], guardianIds, text | 201 id,version,auditSequence,auditHash |
| GET /positions/{id:guid}/preflight | H/A | - | 200 preflight do registro, pendencias |
| GET /positions/{id:guid}/audit | H titular | - | 200 trilha autorizada |
| POST /cases | O/A | positionId, expectedVersion, eventFixture=DEATH_REPORTED | 201 id,state=REPORTED |
| GET /succession | Sessao/projecao | - | 200 caseId,role,state,version,sharedRevision,claims,evidence,invitations,dossier (conforme estado/perfil) |
| POST /cases/{id:guid}/invitations | O | claimId, channel (default DEMO_INBOX) | 201 sent,channel,reason se contato desatualizado |
| POST /invitations/claim | B destinatario | invitationId | 200 claimId,state=CLAIMED |
| POST /cases/{id:guid}/evidence | O/A para DEATH; B proprio/R vinculado para provas individuais | claimId nullable,kind,fixtureId | 201 id,status=PENDING,validationCodes,documentDigest |
| POST /evidence/{id:guid}/review | O independente | decision (APPROVED/REJECTED), reason opcional | 200 id,status |
| GET /evidence/{id:guid}/document | Sessao/projecao autorizada | - | 200 documento estruturado e metadados |
| POST /cases/{id:guid}/attestations | G vigente | expectedSharedRevision,decision (CONFIRM/CONTEST) | 200 confirmations,contests,quorum |
| GET /cases/{id:guid}/guardians | H/O/A | - | 200 version,members,sharedRevision |
| POST /cases/{id:guid}/guardians/replace | O | removedActorId,expectedSharedRevision,fixture=VALID_REPLACEMENT_FIXTURE | 201 version,replacementActorId,requiresNewQuorum |
| POST /cases/{id:guid}/opinions | O | expectedVersion | 201 opinions |
| GET /cases/{id:guid}/opinions | H/O/A/F; B proprio/R vinculado; filtros no handler | - | 200 opinions |
| GET /claims/{id:guid}/representation | H/O/A/B proprio/R vigente | - | 200 minor,version,representativeId,destinationId |
| POST /claims/{id:guid}/representation | A | expectedVersion,fixture (VALID_LINK_FIXTURE/WITHDRAW_LINK_FIXTURE) | 201 id,version,representativeId,requiresNewReview |
| GET /cases/{id:guid}/settlement | Sessao/projecao | - | 200 now,revoked,contests,claims,balances |
| POST /cases/{id:guid}/windows | O | claimId,opinionId | 201 id,closesAt |
| POST /claims/{id:guid}/choice | B proprio/R vigente elegivel | action (PORTABILITY/REDEMPTION) | 201 id,action |
| POST /claims/{id:guid}/approve | O | - | 200 id,expiresAt |
| POST /claims/{id:guid}/quotes | B proprio/R vigente elegivel | - | 201 id,action,units,grossCents,feeCents,netCents,expiresAt,destinationKind,destinationId |
| GET /claims/{id:guid}/quotes/current | B proprio/R vigente/F | - | 200 quote ou null; inclui destino, termos, preco e authorized |
| POST /quotes/{id:guid}/authorize | F independente | - | 200 id,authorized,replayed |
| POST /claims/{id:guid}/execute | B proprio/R vigente elegivel | quoteId,idempotencyKey | 201 id,action,replayed=false; 200 replay valido |
| POST /cases/{id:guid}/disputes | H/B proprio/G vigente | reason | 201 id |
| POST /cases/{id:guid}/resolve | O | fixture=VALID_RESOLUTION_FIXTURE | 200 resolved,requiresNewQuorum |
| POST /cases/{id:guid}/revoke | H | - | 200 revoked |
| GET /acts | Sessao/projecao | - | 200 acts,simulation |
| GET /acts/{id:guid} | Sessao/projecao | - | 200 detalhe assinado e verificacao |
| GET /verification/demo | Publico | - | 200 payload,signature,digest,publicKey,tamperedPayload,scope |
| GET /verification/sample/{variant} | Publico, original/altered | - | 200 application/pdf |
| GET /acts/{id:guid}/pdf | Sessao/ato autorizado e integro | - | 200 application/pdf |
| GET /evidence/{id:guid}/pdf | Sessao/evidencia autorizada | - | 200 application/pdf |
| POST /verification/pdf | Publico para amostra; sessao/projecao para registros privados | code UUID opcional,digest SHA-256 hex minusculo 64 | 200 status,simulation,state quando aplicavel |
| GET /livez | Publico, fora da base /api/v1 | - | 200 status |
| GET /healthz | Publico, fora da base /api/v1 | - | 200 readiness; 503 indisponivel |

## Sequencias e invariantes

- Registro: exatamente tres guardioes distintos; alocacao em basisPoints soma 10000. O caso referencia a instrucao vigente no momento do evento; versionamento e revisao impedem uso de contexto obsoleto.
- Evidencia: tipo DEATH sem claim; IDENTITY/DOCUMENT/RESIDENCE/REPRESENTATION/SUPERVISED_ACCOUNT sujeitos a vinculo e fixture. Revisao independente e estado PENDING; aprovacao exige fonte valida. Substituicao invalida contexto dependente.
- Parecer: ELIGIBLE, REVIEW_REQUIRED, DENIED; depende de evidencias, jurisdição fictícia, idade, revisoes e quorum. Quorum exige 2 confirmacoes distintas e zero contestacoes. Voto nao autoriza dinheiro.
- Recebimento: parecer vigente -> janela -> escolha -> revisao institucional -> cotacao exata -> autorizacao F -> confirmacao B/R. Mudanca de contexto invalida autorizacao. Repetir idempotencyKey com mesma operacao retorna replay; outra operacao conflita. Destino DIRECT adulto ou SUPERVISED com representante e provas vigentes.
- PDF: resultado MATCH, DIFFERENT, UNKNOWN, SUPERSEDED, REVOKED, HISTORICAL, SOURCE_INVALID, REJECTED, PENDING_REVIEW, EVIDENCE_APPROVED ou REGISTRY_UNAVAILABLE. UNKNOWN tambem protege recurso privado sem acesso. Digest prova igualdade de bytes, nao validade juridica. Nenhum upload de bytes exigido para verificacao.

## Fontes e verificacao

Handlers em src/Perene.Api/Endpoints, Program.cs e HttpSupport.cs; DTOs/projecoes nos modulos Domain/Infrastructure; testes de autorizacao, concorrencia e fluxo em tests. O catalogo gerado abaixo e verificavel por scripts/documentation_inventory.py. A matriz de regras e respostas e uma sintese manual, nao geracao OpenAPI. Mudancas de semantica exigem revisao humana do contrato.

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
