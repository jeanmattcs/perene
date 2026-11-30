# Desenvolvimento

## Requisitos

Windows PowerShell, Docker Desktop com Compose, .NET SDK 10.0.404, Node.js/npm e Python 3. O SDK é fixado em global.json.

## Execução local

```powershell
.\start-local.ps1
```

O script inicia o banco, aplica as migrations, provisiona a conta restrita de runtime, instala dependências, compila a interface e inicia a API. Acesse http://localhost:5080/. Os segredos e dados locais ficam fora do Git.

## Estrutura

| Diretório | Responsabilidade |
| --- | --- |
| frontend | Interface React e testes de navegador |
| src/Perene.Domain | Regras de domínio |
| src/Perene.Application | Casos de uso e projeções |
| src/Perene.Infrastructure | Persistência, documentos e auditoria |
| src/Perene.Api | Contratos HTTP e composição |
| src/Perene.Anchor | Worker opcional |
| db | Migrations e privilégios |
| tests | Verificações de domínio e integração |
| deploy | Laboratório de implantação |

## Testes

Com o banco de desenvolvimento ativo e o build Debug disponível, execute na raiz:

```powershell
. .\dev-env.ps1
& $dotnet run --project tests/Perene.Domain.Checks
py -3 tests/architecture_boundaries.py
.\tests\certify.ps1 -LeaveRunning
```

O runner utiliza a porta 5080 e reinicia somente o executável local conhecido. Os resultados ficam em local-data. O teste de readiness utiliza uma base descartável e a porta 5081.

Testes de navegador:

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

Execute sequencialmente para evitar interferência das quotas. O Chromium pode ser substituído por outro executável compatível. A auditoria automatizada verifica estrutura e nomes acessíveis; contraste, ordem de foco e leitura assistiva exigem avaliação própria.

## Build e contratos

```powershell
python scripts/documentation_inventory.py
.\publish-local.ps1
```

A publicação local produz o pacote Release e verifica o inventário de licenças. Mudanças de rotas ou migrations exigem revisão dos contratos e atualização deliberada do catálogo:

```powershell
python scripts/documentation_inventory.py --write
python scripts/documentation_inventory.py
```

O catálogo verifica correspondência estrutural, não a semântica das operações.

Consulte [implantação](DEPLOYMENT.md), [validação técnica](RELEASE_READINESS.md) e [licenças](THIRD_PARTY_INVENTORY.md). Os testes devem ser executados somente sobre ambientes próprios de desenvolvimento.
