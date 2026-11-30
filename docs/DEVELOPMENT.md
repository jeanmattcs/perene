# Desenvolvimento e reprodução

## Estrutura do repositório

```text
frontend/                 React, TypeScript e testes de navegador
src/Perene.Domain/        Regras puras
src/Perene.Application/   Casos de uso e portas
src/Perene.Infrastructure/ Persistência, ledger, documentos e auditoria
src/Perene.Api/           HTTP, middleware e SPA compilada
src/Perene.Anchor/        Worker opcional de âncora
db/                      Migrations SQL e papéis
contracts/               Contrato EVM e instruções locais
tests/                   Checks de domínio e suítes de integração
deploy/                  Laboratório Linux/TLS, backup e retenção
docs/                    Documentação e evidências
scripts/                 Verificações de documentação e manutenção do catálogo
```

## Iniciar

Use Windows PowerShell, Docker Desktop/Compose, Python 3, Node/npm e SDK fixado em global.json (10.0.404). Na raiz:

```powershell
.\start-local.ps1
```

Abra http://localhost:5080/. O processo permanece em primeiro plano. O script cria segredos locais caso necessário, sobe banco, aplica migrations 002–025 (001 na inicialização), provisiona runtime e compila. Preserve o volume do banco. Não use esses scripts em produção.

## Testes

O runner reinicia apenas o executável local conhecido na porta 5080. Requer banco de desenvolvimento e build Debug prontos; gera evidências em local-data.

```powershell
. .\dev-env.ps1
& $dotnet run --project tests/Perene.Domain.Checks
py -3 tests/architecture_boundaries.py
.\tests\certify.ps1 -LeaveRunning
```

Regressão dirigida de documentos e decisões:

```powershell
.\tests\certify.ps1 -Suites @('dossier_basis','cartorio_receipts','document_contract','pdf_verification','security_smoke') -LeaveRunning
```

Navegador (Edge instalado; alternativamente configure um executável Chromium compatível):

```powershell
cd frontend
npm.cmd ci
npm.cmd run format:check
npm.cmd run build
$env:PERENE_CHROMIUM = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node browser-unified.mjs A guided
node browser-unified.mjs B free
node browser-inbox.mjs
node browser-cartorio.mjs
node accessibility-checks.test.mjs
node browser-ui-audit.mjs
node browser-guide-rate.mjs
node browser-ui-recovery.mjs
```

Execute em sequência para evitar quotas compartilhadas. Os testes de navegador não representam pessoas reais. Resultados históricos em [BUILD_STATUS](BUILD_STATUS.md); escopo e pendências em [RELEASE_READINESS](RELEASE_READINESS.md).

O teste atual de acessibilidade usa verificacoes estruturais proprias via Playwright, sem axe-core; nao equivale a WCAG integral. O inventario e os avisos sao verificados por `python tests/license_inventory.py` apos restore locked e npm ci.

## Operação e entrega

- `publish-local.ps1`: build Release local.
- [Laboratório de entrega](DELIVERY_LAB_V1.md): Docker Linux/Caddy, HTTPS local, logs, backup e recuperação.
- [Âncora opcional](../contracts/README.md): ferramentas separadas e testes EVM local.
- `cleanup-expired.ps1`: manutenção administrativa, dry-run por padrão; `-Apply` exige intenção explícita.
- Não exponha 5080/55432, não publique .env, *.local, dumps, builds, dados de teste ou local-data. O laboratório usa CA local, não certificado público.

Antes de publicar, revise licença, declaração de IA, dados, segredos, configuração HTTPS e links. Nenhum ambiente público está autorizado/configurado no repositório local.

## Manter contratos em sincronia

Ao alterar rotas ou migrations, revise [API](API_CONTRACT.md) e [modelo de dados](DATA_MODEL.md) antes de executar:

    python scripts/documentation_inventory.py --write
    python scripts/documentation_inventory.py

O gate compara as rotas literais e objetos CREATE TABLE com as tabelas manuais, gera referencias ao codigo e checa links relativos e fences. Nao substitui testes de contrato, SQL ou revisao de semantica; o script exige atualizacao deliberada do limite 025 ao criar nova migration. Atualize a [rastreabilidade](EDICT_TRACEABILITY.md) e [plano vigente](FINAL_DELIVERY_PLAN.md) se mudar escopo ou criterios de aceite.

## Sequência de fechamento do candidato

1. Confira o Git e os arquivos locais sem imprimir segredos. A documentação e o código devem corresponder ao mesmo checkout. Não publique arquivos ignorados nem artefatos de teste.
2. Na raiz, execute `python scripts/documentation_inventory.py`, `git diff --check` e a verificação de licenças depois de instalar as dependências bloqueadas. Não usar --write para encobrir divergências sem revisão.
3. Com Docker ativo e dados exclusivamente fictícios, use o setup local descrito acima. O teste `tests/readiness.ps1` usa banco descartável e porta 5081; não substitui a validação da instalação limpa/replay das migrations 001–025.
4. Execute a regressão de domínio e o runner de integração (43 suítes declaradas na revisão de 30/11). Registre a contagem realmente executada e o resultado por suíte. A porta 5080 deve pertencer ao executável conhecido; o runner pode reiniciá-lo.
5. Execute os testes de navegador descritos acima e os cenários do [plano final](FINAL_DELIVERY_PLAN.md). O teste de representação anterior usa setup parcial por API; não o confundir com jornada integral do usuário. Revise manualmente contraste, ordem de foco e conteúdo da demo.
6. Gere o pacote Release com `publish-local.ps1`. Para reproduzir HTTPS local, siga [laboratório](DELIVERY_LAB_V1.md); o ambiente público precisa de domínio, TLS válido, configurações próprias e aprovação do titular. Não testar carga, falhas ou manutenção destrutiva contra a demo pública sem autorização.
7. Atualize [resultados](BUILD_STATUS.md) e [gates](RELEASE_READINESS.md). Anote versão Git, schema, comando, resultado, logs locais, limites e regressões não executadas. A publicação e a submissão são etapas separadas.
