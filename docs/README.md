# Documentação Perene

Revisão: 30/11/2026. Baseline funcional: 0eacefa. Os documentos de síntese descrevem o estado conhecido; os relatórios versionados registram decisões e evidências na data em que foram produzidos.

**Ordem de precedência:** código e migrations para comportamento implementado; sínteses vigentes para escopo e orientação; relatórios datados para resultados observados. O edital oficial prevalece para exigências de submissão. Não transformar metas ou testes antigos em afirmações atuais.

## Comece aqui

| Documento | Finalidade |
| --- | --- |
| [PRODUCT.md](PRODUCT.md) | Proposta de valor, papéis, jornadas e escopo vigente |
| [ARCHITECTURE_CURRENT.md](ARCHITECTURE_CURRENT.md) | Arquitetura vigente, diagramas e fronteiras |
| [ENGINEERING_CONTRACT.md](ENGINEERING_CONTRACT.md) | Estados, regras, decisões vigentes e matriz de ameaças |
| [API_CONTRACT.md](API_CONTRACT.md) | Rotas, entradas, respostas, autorizacao e erros |
| [DATA_MODEL.md](DATA_MODEL.md) | Schema 025, entidades, relacoes e invariantes |
| [EDICT_TRACEABILITY.md](EDICT_TRACEABILITY.md) | Rastreabilidade D-6 e gates do edital |
| [FINAL_DELIVERY_PLAN.md](FINAL_DELIVERY_PLAN.md) | Plano vigente, prioridades e criterios de aceite |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Setup, scripts e reprodução |
| [RELEASE_READINESS.md](RELEASE_READINESS.md) | Estado atual, evidências e gates de entrega |
| [SUBMISSION_KIT.md](SUBMISSION_KIT.md) | Roteiro de apresentação e checklist |
| [HUMAN_TEST.md](HUMAN_TEST.md) | Protocolo de validação humana, ainda sem resultados |

## Contratos implementados e decisões específicas

| Documento | Finalidade |
| --- | --- |
| [CARTORIO_PRODUCT_V1.md](CARTORIO_PRODUCT_V1.md) | Emissor, evidências, atos e contatos; leia junto aos incrementos seguintes |
| [PDF_VERIFICATION_V1.md](PDF_VERIFICATION_V1.md) | PDF registrado, hash, escopo e retenção |
| [SUCCESSION_DOSSIER_V1.md](SUCCESSION_DOSSIER_V1.md) | Dossiê, fundamentos históricos e autorizações |
| [HUMAN_AUTHORIZATION_V1.md](HUMAN_AUTHORIZATION_V1.md) | Segregação de revisão e autorização financeira |
| [SUPERVISED_REPRESENTATION_V1.md](SUPERVISED_REPRESENTATION_V1.md) | Representação supervisionada |
| [BACKEND_SECURITY_V5.md](BACKEND_SECURITY_V5.md) | Exatidão, conciliação e privacidade |
| [BACKEND_SECURITY_V6.md](BACKEND_SECURITY_V6.md) | Telemetria, readiness e sessão |
| [ANCHOR_INTEGRATION_V1.md](ANCHOR_INTEGRATION_V1.md) | Worker, outbox e EVM local |
| [DELIVERY_LAB_V1.md](DELIVERY_LAB_V1.md) | HTTPS, backup e carga em laboratório anterior |
| [UI_DIRECTION_V4.md](UI_DIRECTION_V4.md) | Referência visual NHS App |
| [USER_JOURNEY_V1.md](USER_JOURNEY_V1.md) | Jornada unificada, simplificação e pesquisa |

## Evidências e auditorias por baseline

| Documento | Finalidade |
| --- | --- |
| [BUILD_STATUS.md](BUILD_STATUS.md) | Diário cronológico de resultados, não uma certificação cumulativa |
| [CERTIFICATION_MATRIX.md](CERTIFICATION_MATRIX.md) | Matriz T01–T46 e incrementos históricos |
| [UI_CERTIFICATION_V4.md](UI_CERTIFICATION_V4.md) | Auditoria automatizada de versão anterior |
| [JURY_RED_TEAM_V1.md](JURY_RED_TEAM_V1.md) | Achados adversariais e roteiro histórico |
| [ENGINEERING_AUDIT_V2.md](ENGINEERING_AUDIT_V2.md) | Riscos e auditoria de baseline anterior |
| [THIRD_PARTY_INVENTORY.md](THIRD_PARTY_INVENTORY.md) | Inventário de dependências declaradas |
| [LOCKED_DEPENDENCIES.md](LOCKED_DEPENDENCIES.md) | Inventario gerado de todos os lockfiles |

## Histórico de arquitetura e produto — não usar como instrução atual

| Documento | Finalidade |
| --- | --- |
| [ALGORITHMS_ARCHITECTURE_V3.md](ALGORITHMS_ARCHITECTURE_V3.md) | Algoritmos, ADRs e alternativas |
| [ARCHITECTURE_REVIEW_V4.md](ARCHITECTURE_REVIEW_V4.md) | ADRs, trade-offs e fronteiras anteriores |
| [ARCHITECTURE_DIAGRAMS_V4.md](ARCHITECTURE_DIAGRAMS_V4.md) | Diagramas editáveis do baseline 014 |
| [PRODUCT_UX_V2.md](PRODUCT_UX_V2.md) | Especificação e hipóteses anteriores |
| [JURY_DEMO_V2.md](JURY_DEMO_V2.md) | Planejamento inicial da demonstração |
| [JURY_EXPERIENCE_V2.md](JURY_EXPERIENCE_V2.md) | Experiência guiada separada, removida |
| [FREE_EXPERIENCE_V3.md](FREE_EXPERIENCE_V3.md) | Evolução da navegação livre |
| [P1_EXECUTION_V2.md](P1_EXECUTION_V2.md) | Backlog histórico, não prioridade atual |
| [ARCHITECTURE_CURRENT_HISTORICAL.md](ARCHITECTURE_CURRENT_HISTORICAL.md) | Histórico da evolução da arquitetura |
| [RELEASE_READINESS_HISTORICAL.md](RELEASE_READINESS_HISTORICAL.md) | Rastreabilidade histórica R01–R16 |
| [HUMAN_TEST_HISTORICAL.md](HUMAN_TEST_HISTORICAL.md) | Roteiro anterior, sem participantes |
| [CONTINUATION_INDEX_HISTORICAL.md](CONTINUATION_INDEX_HISTORICAL.md) | Índice cronológico anterior |

## Manutenção

Ao alterar produto ou engenharia, atualize a síntese afetada e acrescente resultados reais a BUILD_STATUS.md, com versão, escopo e limitações. Preserve ADRs e evidências anteriores. Mantenha uma única descrição vigente de cada assunto; novas versões só quando houver mudança de contrato. Os arquivos mantêm seus caminhos anteriores para não quebrar referências.

[Voltar ao README](../README.md) · [Índice de continuidade](CONTINUATION_INDEX.md) · [Contrato local](../contracts/README.md)
