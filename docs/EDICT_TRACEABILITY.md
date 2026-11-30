# Rastreabilidade - HackLab Glina D-6

Revisao 30/11/2026. Referencias: Edital no 01/2026 revisado em 27/11, Anexo I p.10, itens 9.2, 9.2-A, 9.3-9.6 e 13; catalogo desafios-v3 pp.16-18; Anexo III p.13. O edital prevalece. Cobertura implementada nao e certificacao do candidato, nota da banca ou admissibilidade formal. As evidencias historicas tem baseline em [BUILD_STATUS](BUILD_STATUS.md).

## Requisitos funcionais

| ID | Exigencia | Fonte de implementacao | Evidencia historica / teste a repetir | Estado |
| --- | --- | --- | --- | --- |
| D6-01 | Cadastro e alteracao de beneficiarios, percentuais e historico | RegistryEndpoints.cs, Domain/Registry.cs, db/001_registry.sql | smoke.py, architecture_smoke.py; registrar e alterar na UI | Implementado |
| D6-02 | Comunicacao do evento sucessorio | SuccessionEndpoints.cs, db/002_succession.sql | succession_smoke.py, cartorio_receipts.py | Implementado |
| D6-03 | Verificar beneficiario e localizar/convocar | EvidenceEndpoints.cs, DocumentEndpoints.cs, db/019-022 | document_contract.py, browser-inbox.mjs, pdf_verification.py | Implementado; contato e identidade sinteticos |
| D6-04 | Confirmacao 2 de 3 pessoas de confianca | SuccessionEndpoints.cs, GuardianSetEndpoints.cs, db/010_guardian_sets.sql | succession_smoke.py, guardian_replacement.py, guardian_races.py | Implementado |
| D6-05 | Motor multi-jurisdicao e parecer justificado | PolicyEndpoints.cs, Domain, db/003_policy.sql, db/009_solaris.sql | edge_smoke.py, historical_replay.py, dossier_basis.py | Implementado; regras ficticias |
| D6-06 | Portabilidade | SettlementEndpoints.cs, db/004,011,016-018 | settlement_smoke.py, browser-unified.mjs A | Implementado |
| D6-07 | Resgate e penalidade explicada | SettlementEndpoints.cs, db/006_financial_integrity.sql | settlement_smoke.py, financial_edges.py, browser-unified.mjs A | Implementado |
| D6-08 | Trilha de auditoria, quem/quando/regra/execucao | AuditEndpoints.cs, db/001,022,023-025 | audit_read.py, cartorio_receipts.py, dossier_basis.py | Implementado; sem garantia contra DBA |
| D6-09 | Duas familias ficticias de paises diferentes | RegistryEndpoints.cs cria A/B; beneficiarios AST/MER e MER/SOL | browser-unified.mjs A/B | Contextos distintos implementados; explicitar pais de origem dos titulares na demo, sem inventar resultado de teste |
| D6-10 | Estados, transicoes e testes concorrentes | Domain, Application, handlers, migrations 010-018 | certify.ps1, guard/dispute/guardian/supervised races | Implementado; regressao atual pendente |
| D6-11 | Explicar limites frente a lei | PRODUCT.md, ARCHITECTURE_CURRENT.md, avisos da demo | Revisao de linguagem e piloto | Documentado; validar compreensao |

## Extensoes avancadas (nao gate do nivel medio)

| Extensao | Estado e evidencias |
| --- | --- |
| Contestacao e revogacao | Implementado; dispute_races.py, financial_guards.py |
| Guardioes substituiveis | Implementado; guardian_replacement.py e guardian_races.py |
| Menor e representacao supervisionada | Implementado; supervised_representation.py nos modos de portabilidade/resgate e corridas; jornada integral UI atual pendente |
| Nova jurisdicao por configuracao | Solaris adicionada via migration 009 sem reprogramar motor; nao existe painel administrativo de regras |
| Nenhuma transferencia fora das regras | Guardas e testes adversariais nos cenarios exercitados; nao prova formal universal |
| Rede de teste | Laboratorio EVM local opcional; catalogo medio permite sistema OU rede de teste |
| Mercado secundario D-9 | Nao implementado e fora do D-6 medio; nao declarar nivel dificil completo |

## Gates de submissao

| ID | Exigencia | Aceite verificavel | Estado |
| --- | --- | --- | --- |
| E01 | 9.2 nome/resumo/detalhes | Campos preenchidos com texto do kit e limites | Texto preparado; plataforma nao confirmada |
| E02 | 9.2-A(a) repositorio publico | URL abre fonte em navegador anonimo, commit final identificado | Publicado em [GitHub](https://github.com/jeanmattcs/perene); commit de submissão final ainda pendente |
| E03 | 9.2-A(a,d) demo sem cadastro/login/setup/download | URL HTTPS, dois cenarios, comprovantes no navegador, sem dados pessoais | Funcional localmente; publicacao e teste externo pendentes |
| E04 | 9.2-A(b) pitch ou slides | Link publico, video ate 3 minutos ou slides | Roteiro pronto; artefato publico pendente |
| E05 | 9.2-A(c) links | Testar anonimamente e manter ate resultado | Pendente |
| E06 | 9.2-A(e) conduta | Revisar textos, codigo e materiais submetidos | Pendente |
| E07 | 9.2-A(f),9.3 entrega completa | Selo Projeto enviado antes de 04/12/2026 23h59 Brasilia | Pendente |
| E08 | 9.4 declaracao IA | Declarar uso real na geracao/revisao de codigo e demais atividades, confirmar termos | Texto pronto; confirmar completude e titularidade |
| E09 | 9.5,13.5 terceiros | Inventario declarado, gate de lockfiles, avisos preservados | 106 npm e 3 NuGet permissivos declarados; escopo externo/infra nao confirmado pela organizacao |
| E10 | 9.6,13 titularidade | Verificar origem do codigo, cessao/licenciamento aplicavel e materiais | Pendente revisao do participante |
| E11 | Composicao/check-in | Confirmar equipe definitiva e check-in na plataforma | Check-in informado pelo participante, nao verificado nesta rodada |
| E12 | Anexo III | Validacao e relevancia medias >=12/20; cinco criterios ate 20 cada | Nao atribuir nota antecipada |

Piloto humano e regressao integral sao medidas de qualidade/validacao, nao gates eliminatorios expressos do item 9.2-A. O plano interno pode exigi-los. Ver [plano de entrega](FINAL_DELIVERY_PLAN.md), [inventario](THIRD_PARTY_INVENTORY.md) e [kit](SUBMISSION_KIT.md).
