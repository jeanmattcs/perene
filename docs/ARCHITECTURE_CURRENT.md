# Arquitetura vigente

Baseline de código: `0eacefa`. Schema exigido pela readiness: **025**. Escopo: simulador D-6 médio. Esta síntese substitui o estado inicial desatualizado; o [registro histórico](ARCHITECTURE_CURRENT_HISTORICAL.md) continua preservado.

## Componentes

```mermaid
flowchart LR
    U[Personagens fictícios] --> SPA[React / TypeScript]
    SPA --> API[ASP.NET Core / API v1]
    API --> APP[Application]
    API --> INF[Infrastructure]
    APP --> DOM[Domain]
    INF --> DOM
    INF --> APP
    INF --> DB[(PostgreSQL 17)]
    DB -. outbox opcional .-> W[Worker C# de âncora]
    W -. ambiente local .-> EVM[EVM local]
```

| Módulo | Responsabilidade |
| --- | --- |
| Domain | Regras puras de distribuição, política jurisdicional, documentos e finanças |
| Application | Casos de uso, progressão e portas de execução |
| Infrastructure | SQL/Npgsql, sessão, ledger, auditoria, documentos, PDFs, projeções e persistência |
| API | Composição, autorização, middleware, contratos HTTP e orquestração |
| Frontend | SPA same-origin, registro, sucessão, central de documentos, dossiê e orientação opcional |
| Anchor | CLI/worker separado para checkpoint e outbox; não necessário ao núcleo |

Domain/Application não dependem de HTTP ou Npgsql. Ainda há SQL e orquestração em handlers; não reivindicamos Clean Architecture integral. A arquitetura monolítica evita distribuição prematura e permite commit atômico.

## Fluxo de confiança

```mermaid
flowchart TD
    I[Instrução versionada] --> C[Caso sucessório]
    C --> E[Evidências assinadas e revisão humana]
    C --> G[Quórum de confiança]
    E --> P[Parecer e fundamentos históricos]
    G --> P
    P --> W[Prazo e escolha]
    W --> A[Revisão institucional]
    A --> Q[Cotação exata]
    Q --> F[Autorização financeira independente]
    F --> X[Confirmação e revalidação]
    X --> L[Ledger, recibo e auditoria atômicos]
```

- Workspace é a unidade de isolamento e serialização de operações concorrentes; revalidação de contexto após lock.
- Instruções, pareceres e versões históricas não são reescritos; substituições invalidam decisões/autorizações quando aplicável.
- Confirmações de duas pessoas de confiança não são autorização financeira. A execução exige cotação vigente e controles independentes.
- Ledger e auditoria são registrados na transação da operação; falhas revertem a movimentação. Valores em unidades inteiras de centavos e cotas, não float monetário.
- Runtime restrito; papéis de manutenção e âncora separados. Segredos e dados locais ignorados pelo Git.
- Sessão fictícia, proteção CSRF, limitação de requisições, telemetria sanitizada e readiness de schema. Quota de criação: 12 tokens, reposição 1/min; demais limites conforme [histórico de segurança](BACKEND_SECURITY_V6.md) e [BUILD_STATUS](BUILD_STATUS.md).

## Documentos e PDF

```mermaid
sequenceDiagram
    participant U as Navegador
    participant API as API autorizada
    participant DB as PostgreSQL
    U->>API: Consultar PDF por ato ou evidência
    API->>DB: Autorizar e buscar registro
    Note over API,DB: Primeiro acesso registra bytes e SHA-256
    DB-->>API: PDF imutável
    API-->>U: Bytes do PDF
    U->>U: Calcular SHA-256 localmente
    U->>API: Código opcional e digest
    API->>DB: Consultar registro e situação da fonte
    API-->>U: Integridade e situação
```

O ato estruturado é assinado com ECDSA P-256 e ligado ao evento de auditoria. PDF é registrado na primeira exportação/consulta, com hash de todos os bytes, vínculo com ato ou evidência e retenção por cascade. A verificação de arquivo externo transmite digest e código, não o conteúdo. O parecer captura evidências e revisão na data da decisão; o recibo identifica a cadeia de autorizações. Dossiê é uma projeção autorizada, não um PDF consolidado assinado.

## Evolução do schema

| Migrations | Incremento |
| --- | --- |
| 001–008 | Registro, sucessão, políticas, liquidação, privilégios, integridade financeira e manutenção |
| 009–015 | Solaris, guardiões versionados, autorização independente, representação, âncora local e retenção |
| 016–018 | Exatidão financeira, conciliação e contexto vigente |
| 019–022 | Evidência assinada, emissor, gate documental, atos e contatos |
| 023–025 | PDF registrado, vínculo com evidência e busca por digest |

## Contratos vigentes e rastreabilidade

- [Contrato de engenharia](ENGINEERING_CONTRACT.md): projeções de estado, composição das políticas, decisões consolidadas e ameaças.

- [Contrato da API](API_CONTRACT.md): rotas, papeis, DTOs principais, respostas e erros.
- [Modelo de dados schema 025](DATA_MODEL.md): entidades, relacoes, invariantes, migrations e papeis do banco.
- [Rastreabilidade D-6](EDICT_TRACEABILITY.md) e [plano de entrega](FINAL_DELIVERY_PLAN.md): requisito, evidencia e aceite.
- Diagramas V4 anteriores sao historicos; os diagramas desta sintese e do modelo de dados representam o contrato atual. A revisao documental nao altera a arquitetura nem certifica runtime.

## Decisões, limites e aprofundamento

[ADRs e trade-offs V4](ARCHITECTURE_REVIEW_V4.md) · [Algoritmos V3](ALGORITHMS_ARCHITECTURE_V3.md) · [Diagramas históricos V4](ARCHITECTURE_DIAGRAMS_V4.md) · [Segurança V5](BACKEND_SECURITY_V5.md) · [Segurança V6](BACKEND_SECURITY_V6.md) · [Contratos documentais](PDF_VERIFICATION_V1.md) · [Dossiê](SUCCESSION_DOSSIER_V1.md).

Não há prova contra DBA comprometido, autenticação institucional real, validação de documentos governamentais, auditoria externa ou ambiente financeiro de produção. Laboratório TLS e backup/restore foram testados em baseline anterior; não confundir com deploy atual. Não adicionar microserviços ou reescrever o backend apenas para apresentação.
