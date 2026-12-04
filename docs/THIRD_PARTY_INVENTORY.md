# Dependências e licenças

Inventário revisado em 30/11/2026. Abrange dependências bloqueadas, ferramentas externas e infraestrutura.

## Dependências da aplicação

O [inventário de lockfiles](LOCKED_DEPENDENCIES.md) contém 106 entradas npm (32 de runtime e 74 de desenvolvimento, incluindo variantes opcionais de plataforma) e três pacotes NuGet únicos em seis lockfiles. As licenças declaradas nesses manifestos são permissivas: MIT, ISC, Apache-2.0, BSD-3-Clause e PostgreSQL.

| Pacote NuGet | Versão | Licença |
| --- | --- | --- |
| Npgsql | 10.0.0 | PostgreSQL |
| Microsoft.Extensions.Logging.Abstractions | 10.0.0 | MIT |
| Microsoft.Extensions.DependencyInjection.Abstractions | 10.0.0 | MIT |

O axe-core 4.10.3 (MPL-2.0), utilizado em uma rodada anterior de testes, foi removido das dependências ativas e substituído por verificações próprias com Playwright. A substituição não equivale a uma auditoria WCAG integral.

Os [avisos de distribuição](../frontend/public/third-party-notices.txt) incluem as dependências de runtime e o Npgsql. Os avisos originais dos pacotes Microsoft e a licença do Npgsql estão em [licenses](licenses/). Os documentos preservam atribuições e licenças de componentes de terceiros.

## Infraestrutura e ferramentas independentes

| Componente | Versão/referência | Licença principal ou termos |
| --- | --- | --- |
| PostgreSQL | 17; digest em deploy/compose.yaml | PostgreSQL |
| ASP.NET Core/.NET | 10.0; SDK 10.0.404 | MIT e avisos de distribuição |
| Caddy | 2.10.2-alpine; digest em deploy/compose.yaml | Apache-2.0 |
| Node/npm | 24.21.0 / 11.19.0 no laboratório | MIT e avisos de distribuição |
| Python | 3.12.10 | PSF e avisos de terceiros |
| PowerShell | Windows PowerShell | Termos Microsoft/Windows |
| Edge/Chromium | Navegador de testes | Termos Microsoft e avisos Chromium |
| Docker Desktop/Compose, Windows e Linux | Infraestrutura externa | Termos e licenças mistas |
| PDFium/Pillow | Ferramentas de inspeção anteriores | BSD-3-Clause / HPND |

As imagens oficiais incluem componentes com licenças próprias, inclusive GPL/LGPL. O inventário interno das imagens ainda não foi verificado. Nenhuma imagem OCI, binário externo ou ferramenta de compilação integra a distribuição de código-fonte.

## Ferramentas da âncora EVM local

O contrato original e o worker opcional estão no repositório. O compilador e o ambiente EVM são instalados separadamente; não participam da execução padrão da aplicação.

| Pacote | Versão | Licença declarada |
| --- | --- | --- |
| @foundry-rs/anvil-win32-amd64 | 1.7.1 | MIT OR Apache-2.0 |
| command-exists | 1.2.9 | MIT |
| commander | 8.3.0 | MIT |
| follow-redirects | 1.16.3 | MIT |
| js-sha3 | 0.8.0 | MIT |
| memorystream | 0.3.1 | MIT |
| os-tmpdir | 1.0.2 | MIT |
| semver | 5.7.3 | ISC |
| solc | 0.8.28 | Wrapper MIT; compilador GPL-3.0 |
| tmp | 0.0.33 | MIT |

A licença principal do Foundry não constitui uma auditoria das dependências compiladas do binário. O escopo das restrições do edital para ferramentas externas, uso histórico e infraestrutura não foi confirmado formalmente pela organização.

## Propriedade intelectual

O código próprio não possui licença aberta concedida. Aplicam-se as condições de titularidade, cessão e licenciamento do edital. A publicação do código não altera as licenças de terceiros.

A [declaração de uso de IA](SUBMISSION_KIT.md#declaração-de-uso-de-ia) descreve a assistência no desenvolvimento. O inventário não constitui aprovação jurídica ou de admissibilidade.

## Verificação

Após npm ci e restore .NET em modo locked, execute:

```powershell
. .\dev-env.ps1
python tests/license_inventory.py
```

O script confere versões, licenças declaradas, metadados, hashes NuGet e avisos. Para alterações de dependências, execute com --write, revise as diferenças e repita sem esse argumento.

## Implantação pública

O Dockerfile raiz e o serviço Render usam Node.js 22 e SDK/runtime .NET 10, além de cliente PostgreSQL e Python mínimo da distribuição base; Render fornece hospedagem sob seus termos. São ferramentas e infraestrutura independentes, não código incorporado aos módulos de domínio. A aplicação não acrescenta dependências npm ou NuGet para as experiências ou slides. As licenças e avisos das dependências distribuídas permanecem nos lockfiles e avisos de terceiros. A infraestrutura Debian inclui componentes sob diversas licenças, inclusive copyleft; não declarar que a imagem inteira é exclusivamente permissiva. A interpretação definitiva da vedação do edital quanto à infraestrutura de terceiros cabe à organização.
