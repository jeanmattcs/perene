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
node browser-ui-audit.mjs
node browser-guide-rate.mjs
node browser-ui-recovery.mjs
```

Execute em sequência para evitar quotas compartilhadas. Os testes de navegador não representam pessoas reais. Resultados históricos em [BUILD_STATUS](BUILD_STATUS.md); escopo e pendências em [RELEASE_READINESS](RELEASE_READINESS.md).

## Operação e entrega

- `publish-local.ps1`: build Release local.
- [Laboratório de entrega](DELIVERY_LAB_V1.md): Docker Linux/Caddy, HTTPS local, logs, backup e recuperação.
- [Âncora opcional](../contracts/README.md): ferramentas separadas e testes EVM local.
- `cleanup-expired.ps1`: manutenção administrativa, dry-run por padrão; `-Apply` exige intenção explícita.
- Não exponha 5080/55432, não publique .env, *.local, dumps, builds, dados de teste ou local-data. O laboratório usa CA local, não certificado público.

Antes de publicar, revise licença, declaração de IA, dados, segredos, configuração HTTPS e links. Nenhum ambiente público está autorizado/configurado no repositório local.
