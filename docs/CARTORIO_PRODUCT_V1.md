# Cartorio digital - produto V1 (28/11/2026)

> Registro da implementação na data indicada; os incrementos posteriores constam em [documentação vigente](README.md).

## Contrato de entrega
Perene e um simulador D-6, nao um cartorio legal. As familias Almeida e Duarte e as jurisdicoes Aster, Meridian e Solaris sao ficticias. O Anexo I do edital revisado em 27/11, desafio D-6 (nivel medio), pede cadastro/alteracao historica dos beneficiarios, comunicacao, verificacao, regras de multiplas jurisdicoes com parecer justificado, portabilidade ou resgate, auditoria e duas familias de paises diferentes. O mercado secundario e testnet do D-9 nao sao requisitos do D-6 medio. O catalogo v3 tem extensoes; nao alegar nivel dificil completo. A entrega publica e a declaracao de IA/licencas seguem gates separados.

## Arquitetura e decisoes
- A21: documentos sinteticos estruturados emitidos no servidor, assinados com ECDSA P-256/SHA-256 por emissor persistente e isolado por workspace. Assinatura P1363, chave publica SPKI, digest SHA-256 dos bytes UTF-8 exatos. Nao usar hash de JSON reserializado. A chave privada fica no banco local do simulador, nao no browser, log ou Git; nao e HSM/PKI. Um administrador comprometido pode reemitir registros; nao e prova legal nem fonte oficial.
- A22: DocumentRules em Domain (sem I/O) e DocumentStore/DemoDocumentIssuer em Infrastructure. Emissao recebe contexto cadastrado, nao aceita documento arbitrario de cliente. Os seletores valid/incomplete/tampered/wrong subject escolhem exemplos didaticos, nao o resultado da validacao. O servidor valida emissor, registro, caso, pessoa, campos e contexto; aprovacao revalida sob lock, com operador distinto e motivo. Novo documento substitui anterior e incrementa as revisoes ja existentes. Parecer, quoruns e autorizacoes continuam dependentes da revisao vigente.
- A23: DocumentActStore.Record chama AuditStore.Append e grava ato no mesmo commit do evento. Ato inclui fatos exatos, hash e canonical da auditoria e snapshot de nomes relevantes; uma representacao assinada por evento. Tipos: termo de instrucao, protocolo, parecer e comprovante de execucao. Nao reconstruir recibo a partir de preco atual. A falha de assinatura/persistencia impede todo o commit. Parecer historico nao equivale a parecer vigente; consultar processo.
- A24: leitura autorizada em CartorioReadStore, DossierProjection puro para pendencias. Mesmo snapshot RepeatableRead do processo, sem segundo workflow ou banco. Limites de 100 atos/tentativas na listagem; detalhe autorizado por ID. Contatos sinteticos: principal atual ou desatualizado, alternativa caixa ficticia. Falha de entrega e registrada sem criar convite; reenvio alternativo cria convite privado.
- A25: browser verifica bytes com WebCrypto e apresenta conteudo, erros, estado e responsavel. Revisao humana exige confirmacao na UI e comando autorizado no servidor. QR contem apenas URL/id do ato e exige sessao/perfil autorizado; amostra publica independente nao consulta registros privados. PDF via imprimir/salvar do navegador, nao assinatura digital de PDF/PAdES. Nao e necessario upload, OCR, KYC, notificacao real ou servico pago.

~~~mermaid
flowchart LR
  Browser["React: registro, revisao, dossie, atos"] --> Api["API: sessao, CSRF, perfil"]
  Api --> Domain["Domain: DocumentRules, regras existentes"]
  Api --> App["Application: DossierProjection"]
  Api --> Infra["Infrastructure: DocumentStore, Issuer, ActStore, AuditStore"]
  Infra --> DB[("PostgreSQL: transacao e locks")]
  DB --> Anchor["Worker/ancora EVM local opcional"]
  Browser --> Verify["WebCrypto: assinatura e digest"]
~~~

~~~mermaid
sequenceDiagram
  participant B as Beneficiario
  participant A as API
  participant D as Banco / emissor
  participant O as Operador
  B->>A: Apresentar exemplo ficticio
  A->>D: Lock, contexto, emitir e validar
  D-->>A: Documento assinado, erros, revisao
  A-->>B: Evidencia pendente
  O->>A: Consultar documento autorizado
  A-->>O: Campos, digest, chave publica e motivos
  O->>A: Revisar com decisao e motivo
  A->>D: Revalidar assinatura, contexto e revisao
  alt Documento vigente e valido
    D-->>A: Aprovar + auditoria atomica
  else Invalido ou substituido
    D-->>A: Bloquear aprovacao
  end
~~~

## Modelo e migracoes
019: payload/digest/assinatura/codigos/motivo nas evidencias. 020: document_issuer por workspace. 021: gate relacional impede uso de evidencia legada sem emissor; em ambiente sintetico de desenvolvimento 263 claims verificados nao executados e 212 casos abertos foram atualizados administrativamente para exigir revisao; nao se inventaram assinaturas historicas. Operacoes concluidas preservadas. 022: actor_contact, contact_attempt, document_act. FKs compostas por workspace, unicidade de ato por evento/tipo/recurso, limites de payload e cascata no purge. Role runtime sem UPDATE/DELETE nos atos e sem UPDATE/DELETE na chave. Retencao do workspace exclui os novos registros. Chave privada e backups requerem protecao; demo nao habilita uso real.

## Acesso
| Recurso | Titular | Operador | Assessor | Beneficiario | Representante | Guardiao/financeiro |
|---|---|---|---|---|---|---|
| Atos | workspace | workspace | workspace | apenas claim proprio nao convidado | claim atualmente representado | negado |
| Documento de evidencia | negado | autorizado | evento | proprio | proprio enviado e vinculo vigente | negado |
| Tentativas de contato | autorizado | autorizado | autorizado | nao | nao | nao |
| Amostra publica | sim | sim | sim | sim | sim | sim |

Os perfis continuam personagens alternaveis dentro do workspace ficticio, nao autenticacao de pessoas reais. Acesso a outro workspace retorna indisponivel; QR nao serve de credencial. Financeiro tem somente projecoes necessarias ao trabalho. A interface nao substitui o gate de API.

## Rotas e roteiro
- /?view=demo: escolher A/B e seguir as jornadas.
- /?view=registry: publicar nova instrucao, abrir termo verificavel, conferir distribuicao e QR; republicar e identificar termo substituido.
- /?view=succession: assessor comunica evento e envia documento incompleto/adulterado/valido; operador abre O que revisar, observa campos e motivos, confirma e aprova apenas documento valido; rejeita e pede novo. Guardioes confirmam; beneficiario aceita convite e apresenta identidade; operador revisa. Contato desatualizado (Miguel/Theo) falha no principal, caixa ficticia recupera entrega. Dossie exibe pendencias, tentativas e atos autorizados.
- /?view=verify: original versus adulterado; browser decide integridade sem consultar workspace.
- /?view=act&id=...: termo/protocolo/parecer/recibo com status, auditoria, assinatura verificada, QR e imprimir/salvar PDF. Sem sessao, acesso negado.
- GET /api/v1/evidence/{id}/document; GET /api/v1/acts; GET /api/v1/acts/{id}; GET /api/v1/verification/demo. /succession retorna dossier no snapshot existente. Campos e regras exatos no codigo.

## Evidencias da rodada
36/36 checks Domain/Application; build C# 0 avisos/erros; frontend TypeScript/Vite aprovado. Suites selecionadas: 3/3 cert-20261128-150122, 4/4 cert-20261128-150245, 5/5 cert-20261128-150446, 5/5 cert-20261128-150856 (sobrepostas; nao somar como distintas). document_contract.py: validade, adulteracao, titular divergente, motivo, rejeicao, substituicao, contato e isolamento. cartorio_receipts.py: quatro atos assinados, valores exatos, idempotencia, privacidade e rollback da execucao. retention_smoke verifica cascata dos novos registros. Edge Chromium em viewport 390: browser-inbox.mjs passou com 109 respostas API, zero erros; browser-cartorio.mjs passou WebCrypto original/adulterado, termo, nomes, QR, PDF valido, mobile e acesso anonimo negado. Evidencias locais em local-data/browser-inbox e browser-cartorio. Regressao integral 41/41 (cert-20261128-151103, exit 0); fresh/replay 001-022, readiness 3/3, replay de pareceres 20/20, Release HTTPS e backup/restore aprovados. Entrega e carga curta registradas em BUILD_STATUS.md.

## Limites e gates
Sem documentos legais, OCR/biometria, KYC, destinatarios reais, assinatura de pessoa fisica, certificados oficiais, prova contra DBA comprometido, mainnet, Sepolia publica ou mercado secundario. PDF e copia de visualizacao do ato, nao arquivo com assinatura juridica. Sem piloto humano, publicacao em dominio autorizado, verificacao final de licencas/admissibilidade ou submissao. Estes gates nao podem ser confundidos com testes locais. Licenca declarada de qrcode 1.5.4: MIT; dependencia fixada no lockfile. Revisar inventario final e declaracao de assistencia de IA (sem IA no produto).
