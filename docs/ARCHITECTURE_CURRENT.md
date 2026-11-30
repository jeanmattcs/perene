# Arquitetura vigente

Arquitetura do protótipo Perene. O serviço utiliza PostgreSQL com schema **025**.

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
- Sessão fictícia, proteção CSRF, limitação de requisições, telemetria sanitizada e readiness de schema. Quota de criação: 12 tokens, reposição de um token por minuto.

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

## Referências

- [Regras de engenharia](ENGINEERING_CONTRACT.md): decisões, estados, invariantes e ameaças.
- [API](API_CONTRACT.md): contratos HTTP e autorização.
- [Modelo de dados](DATA_MODEL.md): entidades, relacionamentos e migrations.
- [Integridade documental](DOCUMENT_INTEGRITY.md): assinatura, PDF registrado e dossiê.
- [Implantação](DEPLOYMENT.md): topologia de execução e operação.

## Limites

O protótipo não oferece garantia contra comprometimento do administrador do banco, autenticação institucional real ou validação de documentos governamentais. A infraestrutura HTTPS foi exercitada em laboratório local, sem implantação pública.
