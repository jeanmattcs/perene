> Registro histórico. Não descreve a versão vigente. Consulte [o índice atual](README.md).

# Estado consolidado da entrega — 28/11/2026

Este é o índice vigente de fechamento. Os documentos V1–V4 e notas originais são histórico de decisões e evidências, não estados atuais independentes. Base de comparação: 10ba16a. Escopo: simulador de continuidade patrimonial D06, não produção financeira. Não confundir testes automatizados com validação jurídica ou humana.

## Rastreabilidade

| Requisito | Estado no simulador | Evidência principal / lacuna |
|---|---|---|
| R01 | Implementado | T01–03: registro, versão, alocação e histórico |
| R02 | Implementado fictício | T04–05 e browser inbox; contato principal atual/desatualizado, tentativa auditada e alternativa na caixa fictícia |
| R03 | Implementado fictício | T06–08 e browser inbox; documento sintético assinado, verificação contextual e revisão independente; não KYC real |
| R04 | Implementado | T09–11, guardian_replacement e guardian_races |
| R05 | Implementado | T13–18, preflight, replay e policy config |
| R06 | Implementado | T19–23, settlement, financial_edges, supervised |
| R07 | Local implementado, extensão pública pendente | T24–25; AN01–06 local; não Sepolia |
| R08 | Implementado | T26–32, dispute/guard races; locks e idempotência |
| R09 | Implementado | A Almeida e B Duarte; browser guiado e supervised |
| R10 | Documentado | README e limites nas interfaces; sem validação jurídica |
| R11 | Implementado com cobertura residual | T12 e guardian_races; falta matriz completa substituição/voto/revogação |
| R12 | Implementado no cenário supervisionado | T16–18/H08; não modela todas formas de representação |
| R13 | Implementado | T33, Solaris via migration/config; não editor administrativo |
| R14 | Não implementado | T34–39; definir cotas versus moedas com organização; não requisito D06 médio |
| R15 | Implementado no escopo atual | T40–41 read-only; contato principal desatualizado sinalizado |
| R16 | Parcial | T42–46, demo local, browser, laboratório HTTPS; deploy público/piloto/edital faltam |

T42–43 continuam parciais: matriz de permissão e payloads por perfil não exaustiva, entradas inválidas e logs não integralmente auditados. T44–45: navegador automatizado passou, falta humano e navegador alternativo. T46: reset/expiração testados, rotina de retenção ampliada na migration 015. Os resultados são atribuídos aos commits/rodadas em BUILD_STATUS, não cobertura percentual.

## Fechamento de engenharia

- Arquitetura fundamental congelada: monólito modular, Domain/Application sem dependência de I/O, API/Infrastructure e PostgreSQL transacional, worker independente. Manter invariantes I1–I10. Não migrar framework ou serviços por estética.
- Próxima extração de código: read model por perfil e validação contextual de settlement (sem modificar permissões, locks ou semântica), reduzir DTOs duplicados. Atualizar os diagramas conforme mudanças. Evitar refactor amplo antes de entrega.
- Retenção: migration 015 protege leases de publicação, SKIP LOCKED por workspace, NOWAIT nas linhas de outbox, limite 1–100 e grace de 24h após expiração. Conta perene_maintenance só executa função restrita, não lê nem escreve tabelas diretamente. Perfil Compose opt-in, ciclo de 1h, até 25 workspaces por ciclo, statement timeout. Não habilitar em bases com dados reais; rotina não ativa por padrão. Backup/retention externa ainda exige política.
- Página de evidências: /?view=evidence, sem sessão ou dados de workspace; números de regressão e carga com baseline explícito, limites e link para demo. Não apresentar evidência local como resultado de produção.
- Segurança: concluir privacidade e autorização por payload, testar logs/API, limites e observabilidade. Carga anterior 21s por fase; teste original de 10min por fase ainda pendente. Backup e TLS apenas laboratório.
- Sepolia: signer separado, persistência raw tx e nonce, política de confirmação/reorg, verificação independente e faucet gratuito; sem garantia de disponibilidade, sem compra. Não publicar hashes privados.
- Mercado: aguarda definição de escopo; preservar cotas e moeda separadas. Não alegar nível difícil integral.

## Gate da banca

Prioridade P0: fluxo claro por perfil, piloto humano (zero participantes até aqui), privacidade, domínio/HTTPS público autorizado, disponibilidade, repositório público revisado, inventário de licenças/IA, pitch e submissão. P1 não pode impedir esses gates. Nenhum novo prazo oficial ou nota inferida. Prazo original 04/12 23h59 BRT, meta interna 18h. Consultar edital oficial para admissibilidade, cessão e licenças. Não incorporar Episyne/Nayatsu.

## Mapa de documentos

- ARCHITECTURE_REVIEW_V4.md: ADRs e dívida residual.
- ARCHITECTURE_DIAGRAMS_V4.md: diagramas editáveis (a renderização pública ainda não conferida).
- ALGORITHMS_ARCHITECTURE_V3.md: algoritmos e provas locais.
- PRODUCT_UX_V2.md e JURY_DEMO_V2.md: objetivos de UX; algumas rotas são alvo, não existentes.
- HUMAN_AUTHORIZATION_V1.md, SUPERVISED_REPRESENTATION_V1.md, ANCHOR_INTEGRATION_V1.md: contratos e limitações específicas.
- DELIVERY_LAB_V1.md: laboratório, performance e recuperação.
- JURY_RED_TEAM_V1.md: riscos de avaliação.
- BUILD_STATUS.md: evidências cronológicas. CERTIFICATION_MATRIX.md: matriz histórica com incrementos; este documento consolida o estado de requisitos.
- HUMAN_TEST.md: protocolo, sem resultados humanos.


## Incremento backend V5

Migrations 016–018 e política de leitura por perfil; R06/R07/R08/R12 reforçados no núcleo e payloads R02/R03 minimizados. Novas garantias, testes e limites em BACKEND_SECURITY_V5.md. Frontend congelado até concluir engenharia; R14 e R16 continuam pendentes.

## Backend V6 operational hardening

Telemetry, readiness/liveness and consistent session read are implemented locally. See BACKEND_SECURITY_V6.md and BUILD_STATUS.md for decisions and evidence. Delivery log rotation is configured and confirmed after local lab container recreation; no public deployment or complete storage/abuse certification.

## Produto cartorial V1
[Contrato, diagramas, testes e limites](CARTORIO_PRODUCT_V1.md). Migrations 019-022: documento sintetico validado, revisao humana, contatos, dossie, atos assinados, verificacao WebCrypto, QR privado e PDF via navegador. D-6 medio mantido. 36/36 checks e 5/5 suites selecionadas finais; browser inbox e cartorio aprovados. Regressao integral 41/41 cert-20261128-151103; detalhes em BUILD_STATUS.md. R14 continua fora do recorte medio; R16 depende de publicacao, piloto e submissao.
