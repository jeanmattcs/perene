# Integridade documental

## Fonte e registro

As evidências são emitidas pelo simulador e vinculadas ao contexto do caso. O emissor utiliza ECDSA P-256; a assinatura e o digest correspondem ao conteúdo estruturado original, não a uma reconstrução posterior. A decisão de revisão permanece separada da assinatura da fonte.

Os atos são registrados na mesma transação do evento de auditoria. O termo captura a instrução vigente, o parecer registra as evidências e regras consideradas, e o comprovante identifica as autorizações efetivamente utilizadas.

## PDF

O PDF é uma cópia registrada do ato ou da evidência. Na primeira exportação autorizada, seus bytes são persistidos com o digest SHA-256. O registro é imutável para o runtime; a retenção acompanha a origem. Migrations 023–025.

O navegador calcula o digest de um arquivo escolhido ou de uma amostra, enviando somente o hash e um código opcional. Não há upload de conteúdo. A busca por digest é limitada ao escopo autorizado e à amostra pública.

| Resultado | Significado |
| --- | --- |
| MATCH | Os bytes correspondem ao registro |
| DIFFERENT | O código é conhecido, mas os bytes não correspondem |
| UNKNOWN | Arquivo desconhecido ou registro inacessível |
| SUPERSEDED / REVOKED / HISTORICAL | Registro íntegro em situação não vigente |
| SOURCE_INVALID / REJECTED / PENDING_REVIEW / EVIDENCE_APPROVED | Situação da evidência |
| REGISTRY_UNAVAILABLE | Registro não pôde ser confirmado |

Os contratos HTTP estão em [API_CONTRACT.md](API_CONTRACT.md).

## Dossiê

O dossiê é uma projeção autorizada das informações já existentes no processo. Organiza vontade, abertura, conferência, decisões e recebimentos. Não é um novo workflow nem um PDF consolidado assinado. O parecer preserva o contexto da emissão, mesmo quando provas posteriores invalidam a decisão vigente.

## Limites

A igualdade de bytes não prova autenticidade civil nem validade jurídica. A assinatura estruturada não equivale a PAdES ou ICP-Brasil. A proteção depende da integridade do emissor, banco e controles de acesso. O administrador comprometido permanece fora das garantias do protótipo.
