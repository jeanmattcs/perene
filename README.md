# Perene
**Continuidade patrimonial com regras explicáveis, revisão humana e auditoria.**

Perene é um cartório digital fictício para o desafio D-6 do HackLab Glina 2026. O titular registra beneficiários e instruções; a instituição coordena o evento, localiza o beneficiário por convite fictício, revisa provas, consolida políticas jurisdicionais e autoriza uma saída específica. A pessoa interessada confirma e o motor financeiro registra uma movimentação simulada. Nenhum documento, ativo ou transferência real é exigido. A tecnologia não substitui a lei, a autenticação institucional ou a decisão humana.

## Experimente
Ambiente atual local: **http://localhost:5080/?view=demo**. Não é link público de submissão. Sem cadastro, download ou carteira para usar a aplicação já executada.
- Planejamento: publicar e revisar percentuais, pessoas de confiança, histórico e Preflight.
- Família Almeida: Clara mantém 14.400 cotas; Miguel pode resgatar 9.600 cotas, bruto USD 96.000, penalidade USD 4.800 e líquido USD 91.200. A jornada prepara as cotações por operações reais, mas não as autoriza financeiramente nem executa.
- Família Duarte: Lia exige representação supervisionada; Theo tem recebimento negado por Solaris. Compare pareceres e abra contestação. Explore a conta supervisionada e a troca de representante sem crédito direto ao menor.

Os papéis alternáveis e o relógio acelerável são exclusivos do simulador. Aster, Meridian e Solaris são jurisdições fictícias. Não usar dados pessoais, documentos reais, carteiras reais ou valores reais.

## Engenharia
.NET 10 / C#; monólito modular Domain, Application, Infrastructure e API; PostgreSQL 17 como fonte de verdade; React/TypeScript/Vite same-origin. Locks por workspace, revisão contextual, quórum 2/3, controle de quatro olhos, cotação monotônica, idempotência, ledger por ativo, auditoria encadeada. Integração de checkpoint/outbox com contrato Solidity em EVM **local** via CLI C# separado; nenhuma publicação em Sepolia pública, signer real ou daemon em produção. Mercado secundário ainda não implementado; D06 médio permite registro convencional. Não alegar nível difícil integral.

## Executar localmente (desenvolvimento)
Pré-requisitos: Windows PowerShell, SDK em global.json, Node/npm compatíveis com package-lock, Docker Desktop/Compose e Python 3 para testes. Configure DOTNET_ROOT ou PERENE_DEV_HOME conforme necessário. Portas locais 5080 e 55432; não expor diretamente à internet.
1. Na raiz, execute `start-local.ps1` (em PowerShell: ` .\start-local.ps1`). O script prepara banco, aplica migrations, gera segredos locais, compila e inicia API. A migration inicial é executada na criação do banco.
2. Abra a URL local acima. Para executar testes, use outra janela: ` .\tests\certify.ps1 -LeaveRunning`. O runner reinicia apenas a API local de desenvolvimento; não executar contra produção. Os testes destrutivos são limitados a fixtures descartáveis próprias.
3. Âncora opcional: ver [contracts/README.md](contracts/README.md) e [docs/ANCHOR_INTEGRATION_V1.md](docs/ANCHOR_INTEGRATION_V1.md). Provisionamento específico, ferramentas externas separadas, execução local via `tests/certify-anchor.ps1`. O núcleo não depende da âncora.
4. `.env`, `.runtime.local`, `.anchor.local`, artefatos locais, builds e dados do banco não entram no Git. Nunca publicar segredos. Consulte `cleanup-expired.ps1` para manutenção administrativa; por padrão lista candidatos, remoção exige `-Apply`.

## Evidências e limites
- [Estado e resultados observados](docs/BUILD_STATUS.md)
- [Matriz de testes e invariantes](docs/CERTIFICATION_MATRIX.md)
- [Arquitetura atual](docs/ARCHITECTURE_CURRENT.md)
- [Roteiro para avaliar e achados adversariais](docs/JURY_RED_TEAM_V1.md)
- [Piloto humano](docs/HUMAN_TEST.md) — ainda não realizado.
- [Índice de continuidade](docs/CONTINUATION_INDEX.md)

Sem autenticação institucional real, validação jurídica, documentos reais, integração bancária ou custódia. A auditoria local depende de referência confiável; a âncora local não prova veracidade documental. Deploy público HTTPS, carga sustentada, privacidade/logs, piloto humano e gates formais do edital permanecem pendentes. O produto não usa IA. Ferramentas de IA generativa auxiliaram pesquisa, especificação, documentação, programação e testes; revisar e declarar no campo oficial. Inventário e condições de licenciamento/cessão ainda requerem confirmação de escopo, incluindo ferramentas de desenvolvimento e admissibilidade das notas preparatórias. Projeto independente, não incorpora Episyne ou Nayatsu. Código iniciado durante a janela oficial em 28/11/2026. Notas pré-janela preservadas separadamente, sem publicar automaticamente.


## Revisão técnica para a banca

- [Decisões de arquitetura e trade-offs](docs/ARCHITECTURE_REVIEW_V4.md)
- [Diagramas editáveis](docs/ARCHITECTURE_DIAGRAMS_V4.md)
- Execute `py -3 tests/architecture_boundaries.py` para verificar o grafo de dependências e a fronteira blockchain.


## Laboratório de entrega

[Infraestrutura e ensaios de entrega](docs/DELIVERY_LAB_V1.md): Release em Docker Linux com Caddy HTTPS local, PostgreSQL privado, backup/restore e carga 1/5/10 sessões. Execute o roteiro no documento para reproduzir. A CA local não é válida para a banca; a publicação pública permanece pendente.


## Estado consolidado

[RELEASE_READINESS.md](docs/RELEASE_READINESS.md): requisitos, evidências e pendências. Página de evidências no ambiente executado: /?view=evidence. A retenção automática é opt-in no laboratório, não ativada por padrão.

## Cartorio documental
[Produto cartorial V1](docs/CARTORIO_PRODUCT_V1.md): evidencias sinteticas assinadas e validadas, revisao humana, termo/protocolo/parecer/recibo, dossie, contatos e pendencias. Em `/?view=verify` confira original e adulterado sem sessao; atos privados tem QR autorizado e impressao/salvar PDF. Assinatura do emissor ficticio, sem validade juridica.

## Experiência principal da banca
A página inicial abre a demonstração interativa: escolha Almeida ou Duarte e acompanhe decisões explicadas. O modo livre permanece disponível. Consulte [JURY_EXPERIENCE_V2](docs/JURY_EXPERIENCE_V2.md).
