# Cobertura do desafio D-6

Referência: edital HackLab Glina 2026, revisão de 27/11, Anexo I, e catálogo de desafios, páginas 16–18. Escopo: nível médio.

| Requisito | Implementação | Referência de teste |
| --- | --- | --- |
| Cadastro, percentuais e histórico de beneficiários | RegistryEndpoints, Registry, migration 001 | smoke.py |
| Comunicação do evento sucessório | SuccessionEndpoints, migration 002 | succession_smoke.py |
| Identificação e conferência documental | EvidenceEndpoints, DocumentEndpoints, migrations 019–022 | document_contract.py |
| Confirmação por duas de três pessoas de confiança | SuccessionEndpoints, GuardianSetEndpoints, migration 010 | guardian_replacement.py |
| Parecer de múltiplas jurisdições | JurisdictionPolicy, PolicyEndpoints, migrations 003 e 009 | edge_smoke.py, historical_replay.py |
| Portabilidade e resgate | SettlementEndpoints, migrations 004–018 | settlement_smoke.py, financial_edges.py |
| Trilha de auditoria | AuditEndpoints, atos e PDFs | audit_read.py, cartorio_receipts.py |
| Estados e concorrência | CaseProgress, transações e locks | certify.ps1 |
| Dois contextos familiares | Almeida e Duarte; jurisdições dos beneficiários distintas | browser-unified.mjs |

As novas sessões registram e exibem a jurisdição fictícia do titular (Almeida: AST; Duarte: MER), separada da estrutura AST. O comparador público utiliza JurisdictionPolicy com uma política hipotética em memória, sem alterar o catálogo operacional. A cobertura funcional não substitui a validação integrada do candidato final.

A proteção de menores, a substituição de pessoas de confiança e a contestação complementam o escopo. A âncora EVM é local e opcional. Não há integração com mercado secundário nem entrega integral do nível difícil.

[Validação e estado atual](RELEASE_READINESS.md)
