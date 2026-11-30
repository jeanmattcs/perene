> Registro histórico. Não descreve a versão vigente. Consulte [o índice atual](README.md).

# Perene — índice de continuidade (28/11/2026)
Baseline de código: 0c39bd5. Esta rodada é documentação para implementação, sem alterações no código/schema, sem nova certificação P0 ou P1. Os resultados técnicos citados são do baseline; health 200 confirmado em 28/11. Não confundir metas e propostas com resultados.

## Ordem de leitura
1. PRODUCT_UX_V2.md — produto, referências, personas, design system, navegação, estado/ação, dados por papel, duas famílias e aceite visual.
2. JURY_DEMO_V2.md — edital, experiência anônima, cenários guiado/livre, rastreabilidade, pitch e gate de submissão.
3. ENGINEERING_AUDIT_V2.md — arquitetura atual, evidências e riscos, invariantes, plano de segurança e gates.
4. P1_EXECUTION_V2.md — backlog ordenado, contratos e testes R11–R15 e AN01–06; bloqueadores, cortes e definição de pronto.
5. ARCHITECTURE_CURRENT.md / CERTIFICATION_MATRIX.md / BUILD_STATUS.md / HUMAN_TEST.md — implementação comprovada, matriz histórica e roteiro de piloto.
Documentação histórica preservada na pasta original do projeto, incluindo DESIGN, UX_REFINEMENT, REQUIREMENTS, DOMAIN, ENGINEERING, EXECUTION, PITCH, AUDIT_ANCHOR e EDITAL; não sobrescrever decisões nem publicar notas preparatórias sem confirmar admissibilidade. Fontes oficiais: Edital_Hacklab_Glina_2026.pdf e desafios-v3.pdf. Os arquivos V2 refinam apresentação e plano, não substituem requisitos oficiais.
## Decisão de continuidade
Primeiro read models/privacidade e UI/demo P0, com piloto e gate público. Depois preflight e jurisdição, substituição de guardiões, representação, âncora opcional e mercado condicionado a escopo. É possível desenvolver P1 localmente mantendo baseline funcional; nunca declarar P0 publicado ou certificado integralmente antes dos gates. Não refatorar novamente toda arquitetura. Sem IA no runtime; declarar assistência de IA na implementação. Sem dados reais, mainnet ou gasto obrigatório.


## Evolução posterior

[ALGORITHMS_ARCHITECTURE_V3.md](ALGORITHMS_ARCHITECTURE_V3.md) consolida os ADRs, algoritmos e tradeoffs. Preflight, Solaris e substituição de guardiões receberam implementação local; âncora tem primitiva e verificador de prefixo locais e fonte de contrato candidata, sem publicação. Ver BUILD_STATUS.md para evidência e lacunas. A descrição V2 do estado P0 é histórica.


## Representação supervisionada e contrato local

SUPERVISED_REPRESENTATION_V1.md documenta o novo fluxo implementado, invariantes, decisões e lacunas. contracts/README.md documenta AN02 no EVM local, ainda sem publicação pública. Ver BUILD_STATUS.md para resultados atuais.


## Integração local e revisão da banca

[ANCHOR_INTEGRATION_V1.md](ANCHOR_INTEGRATION_V1.md) documenta o worker local e seus limites. [JURY_RED_TEAM_V1.md](JURY_RED_TEAM_V1.md) consolida 20 achados, roteiro independente e gates de submissão. Nova jornada em /?view=demo; não publicação pública. Ver BUILD_STATUS.md para resultados observados.


## Arquitetura V4

[ARCHITECTURE_REVIEW_V4.md](ARCHITECTURE_REVIEW_V4.md): decisões, alternativas, trade-offs e dívida técnica. [ARCHITECTURE_DIAGRAMS_V4.md](ARCHITECTURE_DIAGRAMS_V4.md): oito diagramas Mermaid da implementação e do alvo de deploy. Ver BUILD_STATUS.md para testes da versão.


## Entrega V1

[DELIVERY_LAB_V1.md](DELIVERY_LAB_V1.md): compose separado, TLS local, backup/restore, teste de logs, carga curta e gates de deploy público. Não usar endereço local na submissão.


## Referência de fechamento

[RELEASE_READINESS.md](RELEASE_READINESS.md) consolida R01–R16, lacunas de teste e gates atuais. As seções anteriores são histórico.


## Backend security V5

[BACKEND_SECURITY_V5.md](BACKEND_SECURITY_V5.md): contratos de leitura, cotações, constraints de liquidação, conciliação, contexto vigente e trade-offs. BUILD_STATUS contém resultados observados.

## Backend security V6

[BACKEND_SECURITY_V6.md](BACKEND_SECURITY_V6.md): ADR A18–A20, sanitized request telemetry, bounded delivery logs, readiness/liveness and consistent session snapshot. No frontend changes. Observed results in BUILD_STATUS.md.

## Cartorio V1
[CARTORIO_PRODUCT_V1.md](CARTORIO_PRODUCT_V1.md) consolida as sete funcionalidades de produto, ADR A21-A25, diagramas, matriz de acesso, roteiro e resultados. A regressao e a entrega local constam no BUILD_STATUS.md; nao assumir deploy publico.

## Interface da banca V2
[JURY_EXPERIENCE_V2.md](JURY_EXPERIENCE_V2.md): jornada interativa, arquitetura de informação, linguagem, erros e testes do navegador. O núcleo do cartório permanece congelado.

## Experiência livre V3
[FREE_EXPERIENCE_V3.md](FREE_EXPERIENCE_V3.md): arquitetura de informação do acompanhamento, registro e estados por perfil.

## Direção visual V4
[UI_DIRECTION_V4.md](UI_DIRECTION_V4.md) prevalece sobre referências visuais V2/V3 e sobre a rota de pitch antiga.

## Certificação da UI V4
[UI_CERTIFICATION_V4.md](UI_CERTIFICATION_V4.md): resultados, correções e limites da auditoria automatizada.

## Verificação de PDFs
[PDF_VERIFICATION_V1.md](PDF_VERIFICATION_V1.md) prevalece sobre o comparativo público antigo e descreve o fluxo, endpoints, limites e testes.

## Dossiê sucessório
[SUCCESSION_DOSSIER_V1.md](SUCCESSION_DOSSIER_V1.md) define finalidade, integração ao produto, prova histórica e limites; complementa PDF_VERIFICATION_V1.md.

## Jornada simplificada
[USER_JOURNEY_V1.md](USER_JOURNEY_V1.md): referências, decisões de UX, resultados e limites.
