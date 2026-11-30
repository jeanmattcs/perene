# Contrato de engenharia — regras, decisões e ameaças

Revisão: 30/11/2026. Referência: código local e migrations 001–025. Complementa [arquitetura vigente](ARCHITECTURE_CURRENT.md), [API](API_CONTRACT.md) e [modelo de dados](DATA_MODEL.md). Não é uma nova certificação. A mudança de contrato exige decisão explícita, testes e atualização dos documentos afetados.

## Estados e transições

Os estados de caso são projeções calculadas, não uma máquina persistida independente. A fonte é [CaseProgress.cs](../src/Perene.Application/CaseProgress.cs) e [SuccessionRules.cs](../src/Perene.Domain/SuccessionRules.cs). Antes de existir caso, a API retorna NOT_REPORTED. A precedência do projetor é a seguinte:

| Estado | Condição / significado |
| --- | --- |
| REVOKED | Revogação do caso; recibos anteriores permanecem históricos |
| SETTLED | Todas as claims liquidadas |
| ON_HOLD | Contestação aberta; impede novas liquidações |
| PARTIALLY_SETTLED | Pelo menos uma claim liquidada, mas não todas |
| REPORTED | Caso aberto, sem evidência de óbito registrada |
| EVIDENCE_REVIEW | Óbito ainda não aprovado ou nenhuma claim verificada após quórum |
| GUARDIAN_REVIEW | Óbito aprovado, menos de duas confirmações válidas |
| POLICY_REVIEW | Quórum e evidência satisfeitos; ao menos uma claim verificada, sem janela/revisão pronta |
| CONTEST_WINDOW | Contexto de análise e janela presente, sem estado READY |
| READY | Revisão institucional pronta em ao menos uma claim; não é autorização financeira nem execução |

Não exigir progressão linear entre estados: revisão, contestação, mudança de composição ou nova evidência podem invalidar contexto e regredir a projeção. O servidor, não o texto da UI, decide cada comando.

Claim: INVITED → CLAIMED → VERIFIED (identidade e documento aprovados); SETTLED após execução. Verificação pode regredir antes da liquidação ao substituir/rejeitar prova. VERIFIED por si só não implica elegibilidade.

Evidência: PENDING → APPROVED ou REJECTED por revisor autorizado e distinto do autor; não reescrever a prova histórica. Substituição cria novo registro e altera a revisão relevante. Guardiões confirmam/contestam na revisão e no conjunto vigente. Resolução requer novo quórum. Parecer ELIGIBLE, REVIEW_REQUIRED ou DENIED; decisão histórica permanece, mas não concede direito de executar.

## Motor jurisdicional e recebimento

Fonte: [JurisdictionPolicy.cs](../src/Perene.Domain/JurisdictionPolicy.cs), [PolicyEndpoints.cs](../src/Perene.Api/Endpoints/PolicyEndpoints.cs), migrations [003](../db/003_policy.sql) e [009](../db/009_solaris.sql).

- A estrutura está fixada em AST (Aster), as jurisdições de beneficiários são AST, MER (Meridian) e SOL (Solaris). O país do titular não está modelado explicitamente no seed. Não confundir país de estrutura com residência da família. A explicitação das duas origens é requisito de aceite pendente; não alterar regras para satisfazer apenas uma narrativa.
- Selecionar a versão de política efetiva por jurisdição na data de avaliação (policyAsOf, ou evento quando não fornecida); união de provas requeridas, interseção de ações permitidas, maior prazo e restrição mais forte. Jurisdição desconhecida retorna REVIEW_REQUIRED. Idade é calculada na data do evento; menor com supervisão exige provas de vínculo e conta supervisionada. Destino REPRESENTATIVE sem supervisão não tem execução no MVP.
- Uma negativa da regra ou falta de prova não pode ser convertida em elegibilidade pelo navegador. O parecer registra versão, digest e fundamento. A substituição de política/evidência ou representação exige revalidação.

```mermaid
flowchart TD
    A[Parecer elegível e vigente] --> B[Operador abre janela]
    B --> C[Beneficiário ou representante escolhe saída]
    C --> D[Operador revisa após encerramento do prazo]
    D --> E[Beneficiário ou representante pede cotação]
    E --> F[Autorizador financeiro autoriza cotação exata]
    F --> G[Beneficiário ou representante confirma]
    G --> H{Contexto e autorização ainda válidos?}
    H -->|Sim| I[Commit de ordem, ledger, recibo e auditoria]
    H -->|Não| J[Recusar sem movimentar; reconciliar estado]
```

A escolha pode ser registrada durante a janela; a revisão institucional exige seu encerramento. Revisão preliminar expira em 7 dias simulados; cotação em 5 minutos simulados. Alterações de contexto, cotação, termos, preço ou representação invalidam permissões dependentes. Reemissão usa ordinal monotônico. Portabilidade move cotas; resgate calcula bruto, penalidade aplicável antes da carência e líquido em inteiros. Nenhum dinheiro real.

## Registro consolidado de decisões vigentes

| Decisão | Motivação / alternativa descartada | Consequência e fonte |
| --- | --- | --- |
| Monólito modular, PostgreSQL e lock por workspace | Evitar consistência distribuída e orquestração prematura | Serializa comandos do mesmo workspace; [algoritmos](ALGORITHMS_ARCHITECTURE_V3.md) |
| Regras puras e I/O nos adaptadores | Testabilidade e previsibilidade; evitar regra duplicada na UI | Domain/Application independentes de HTTP/Npgsql; ainda há SQL em handlers |
| Política declarativa versionada | Evitar código por país e decisão opaca | Novos países por configuração controlada; sem painel de regras |
| Inteiros, ledger e constraints relacionais | Evitar float monetário e dupla execução | Exatidão, reconciliação, rollback; [segurança V5](BACKEND_SECURITY_V5.md) |
| Quatro olhos e consentimento | Evitar que confirmação de óbito ou revisão vire pagamento | Autorização financeira exata e distinta; [autorização](HUMAN_AUTHORIZATION_V1.md) |
| Representação versionada | Evitar reaproveitar poderes antigos ou crédito pessoal ao representante | Conta segregada; novas provas; [representação](SUPERVISED_REPRESENTATION_V1.md) |
| Emissor por workspace e atos assinados no commit | Evitar reconstrução de fatos a partir do estado atual | Dependência do DB/emissor; sem PKI oficial; [cartório](CARTORIO_PRODUCT_V1.md) |
| PDF registrado por bytes, dossiê como projeção | Separar integridade de validade e evitar workflow duplicado | SHA-256 no navegador, acesso contextual, histórico imutável; [PDF](PDF_VERIFICATION_V1.md) e [dossiê](SUCCESSION_DOSSIER_V1.md) |
| Âncora local opcional | Evitar dependência de rede, gás e carteira na demo | Não transfere ativos nem oferece prova pública; [âncora](ANCHOR_INTEGRATION_V1.md) |
| Telemetria sanitizada, readiness e liveness distintos | Evitar vazamento e encaminhar tráfego a instância não pronta | [segurança V6](BACKEND_SECURITY_V6.md); readiness não verifica todo o schema |
| Sessão e personagens fictícios | Permitir avaliação sem cadastro ou KYC | Não é IAM institucional; nenhuma informação real deve ser inserida |
| Jornada única e dicas opcionais | Evitar segundo workflow e aprovações automáticas | Mesmas regras para modo guiado/livre; [jornada](USER_JOURNEY_V1.md) |

As referências históricas preservam IDs de ADR, alternativas, testes e baselines. Não criar microserviços ou expandir o escopo somente para elevar a percepção de engenharia.

## Matriz de ameaças e controles

| Ameaça | Controle implementado | Evidência/limite residual |
| --- | --- | --- |
| Acesso cruzado, IDOR | Sessão, filtros de workspace, FKs compostas, projeções por vínculo | authorization_matrix.py, payload_privacy.py; não é RLS nem prova exaustiva |
| CSRF e alteração de perfil | Cookie, token, rotação e revalidação | security_smoke.py; personagens trocáveis por design, sem IAM real |
| Documento adulterado ou sujeito errado | Assinatura ECDSA, digest, contexto, revisão independente | document_contract.py, pdf_verification.py; fonte sintética, não autentica certidão externa |
| Autorização vencida ou contexto antigo | Revisões, validade, digest, ordinal, recheck sob lock | human_authorization.py, dossier_basis.py, choice_and_idempotency.py |
| Corrida contestação/revogação/execução | Lock por workspace, constraints e rollback | financial_guards.py, dispute_races.py, guardian_races.py |
| Fraude por destino ou valor | Cotação exata, consentimento, ledger e guardas relacionais | exact_settlement_db.py, account_reconciliation.py, supervised_representation.py |
| Reescrita de histórico | Encadeamento de hash e atos assinados; privilégios de runtime | audit_read.py, historical_replay.py; DBA comprometido continua fora da garantia |
| Vazamento por logs e PDF | DTOs restritos, telemetria sanitizada, verificação privada, retenção | log_privacy.py, delivery_log_privacy.py, retention_smoke.py; revisão operacional pendente |
| Exaustão de recursos | Quotas, TTL, limites de arquivo e logs | rate_smoke.py, fair_use.py, teste curto delivery_load.py; carga sustentada e internet pendentes |
| Dependência externa indisponível | Núcleo independente de EVM; liveness/readiness; backup | anchor_offline.py, readiness.ps1, delivery_smoke.py; alta disponibilidade não demonstrada |
| Dependência/licença incompatível | Lockfiles e gate de inventário | license_inventory.py; licenças internas de imagens e escopo formal pendentes |

Os nomes de scripts são referências a evidências anteriores ou testes a repetir, não resultados novos. Testes de segurança só no ambiente próprio autorizado. Consulte [matriz de certificação](CERTIFICATION_MATRIX.md) e [plano](FINAL_DELIVERY_PLAN.md) para aceite.

## Manutenção do contrato

Alterar o código que implementa uma regra exige atualizar este resumo somente se o contrato mudar, atualizar o documento específico, adicionar teste positivo/negativo e, quando aplicável, concorrência/rollback. Registrar resultado, versão e escopo em BUILD_STATUS. Não modificar evidência histórica para esconder divergência.
