# Inventario e licenciamento de terceiros - Perene

Revisao: 30/11/2026. Escopo: fonte entregue, dependencias bloqueadas, ferramentas externas e infraestrutura. Nao constitui parecer juridico nem aprovacao da GLINA.

## 1. Dependencias do repositorio

O [inventario gerado](LOCKED_DEPENDENCIES.md) lista todos os caminhos npm (inclusive opcionais) e os pacotes NuGet unicos dos seis lockfiles. O gate `python tests/license_inventory.py` exige licencas explicitamente permitidas (MIT, Apache-2.0, ISC, BSD-3-Clause, PostgreSQL), metadados dos pacotes instalados, integridade registrada, hashes locais NuGet e avisos de distribuicao. Uma licenca nova/desconhecida exige revisao; nao se presume permissiva. A lista de licencas nao substitui a leitura dos avisos de terceiros.

- npm: 106 entradas, 32 runtime e 74 dev, incluindo variantes opcionais de plataforma. 56 instaladas nesta maquina. Axe-core 4.10.3 (MPL-2.0) removido do manifesto, lockfile e teste ativo; nenhum pacote copyleft declarado nos lockfiles atuais.
- NuGet: Npgsql 10.0.0 (PostgreSQL), Microsoft.Extensions.Logging.Abstractions e Microsoft.Extensions.DependencyInjection.Abstractions 10.0.0 (MIT, worker opcional). Metadados nuspec, contentHash de restauracao e SHA-512 dos arquivos locais conferidos. A API usa Npgsql; as dependencias de logging/DI do worker constam no inventario mesmo fora do deploy padrao.
- Avisos npm da clausura runtime e licenca Npgsql preservados em [third-party-notices.txt](../frontend/public/third-party-notices.txt), servido no build web. Avisos fornecidos pelos pacotes Microsoft em [licenses](licenses/). Npgsql: [licenca do commit declarado no nuspec](https://github.com/npgsql/npgsql/blob/a18021849f244716d3b68eefd705677f131f9ace/LICENSE). Avisos de terceiros podem mencionar licencas diferentes: a presenca de um aviso nao equivale a uma dependencia direta nem prova ausencia de componentes copyleft internos.
- Scripts Python de teste usam biblioteca padrao; PowerShell e Node APIs nativas, sem pacote Python de runtime declarado. CSS usa fontes de sistema; nenhum arquivo binario de imagem, fonte, PDF, DLL ou WASM de terceiros rastreado no Git na revisao. PDFs gerados pelo codigo proprio e fixtures ficticias. Nao declarar autoria de ativos externos sem verificar sua origem.
- A auditoria automatizada anterior com axe permanece historica. A substituta original usa Playwright (Apache-2.0), nomes acessiveis, idioma/titulo, IDs duplicados, alternativas textuais e overflow. Nao equivale a axe nem a WCAG integral; contraste, ordem de foco e leitor de tela exigem verificacao manual.

## 2. Infraestrutura independente (nao vendorizada)

| Componente | Versao/referencia | Licenca ou termos principais | Escopo |
| --- | --- | --- | --- |
| PostgreSQL | 17; digest fixado em deploy/compose.yaml | PostgreSQL | Servico de banco separado |
| ASP.NET Core/.NET | 10.0; digest fixado em deploy/Dockerfile; SDK 10.0.404 | MIT do projeto, avisos de terceiros da distribuicao | Runtime e SDK externos |
| Caddy | 2.10.2-alpine; digest fixado em deploy/compose.yaml | Apache-2.0 do projeto | Proxy separado |
| Node/npm | 24.21.0 / 11.19.0 no lab | MIT do projeto, avisos de terceiros | Build e testes |
| Python | 3.12.10 | PSF e avisos de terceiros | Testes |
| PowerShell | Windows PowerShell | Termos Microsoft/Windows | Ferramenta de desenvolvimento |
| Edge/Chromium | navegador local | Termos Microsoft/avisos Chromium | Testes e ambiente do usuario |
| Docker Desktop/Compose, Windows, Linux/base images | ferramentas e imagens externas | Termos Docker/Microsoft; licencas mistas, incluindo copyleft em componentes de SO | Plataforma, nao codigo proprio |
| PDFium/Pillow | ferramentas de inspecao historica | BSD-3-Clause / HPND (Pillow), respectivos avisos | Nao integrados ao build/runtime |

Imagens oficiais incluem bibliotecas e utilitarios do sistema com licencas proprias (inclusive GPL/LGPL). Nao rotular a imagem inteira como MIT/Apache/PostgreSQL. As imagens sao referenciadas pelos digests existentes; nenhuma imagem OCI ou binario de terceiro integra o repositorio. O Docker daemon estava indisponivel na revisao; inventario interno/SBOM dos digests nao verificado. Antes de redistribuir imagens, inventariar os componentes e preservar avisos/obrigacoes da distribuicao. A entrega do codigo e a demo hospedada nao devem ser confundidas com redistribuicao de imagens.

Fontes: https://hub.docker.com/_/postgres ; https://hub.docker.com/_/caddy ; https://github.com/dotnet/runtime ; https://www.postgresql.org/about/licence/ ; https://github.com/caddyserver/caddy ; https://nodejs.org/en/about ; https://docs.python.org/3/license.html .

## 3. Laboratorio de ancora EVM - externo, opcional, fora da demo padrao

Contrato original UNLICENSED e worker C# permanecem no repositorio. Nenhum compilador, binario Anvil, bytecode compilado, pacote npm de ancora ou recibo local e entregue. O build padrao e a demo nao executam o compilador ou o worker; reproduzir o laboratorio e uma atividade opcional, nao requisito de submissao. Evidencia local nao e prova publica Sepolia.

Inventario do lockfile separado D:/PereneDev/anchor-tools (fora do Git):
| Pacote | Versao | Licenca declarada/verificada |
| --- | --- | --- |
| @foundry-rs/anvil-win32-amd64 | 1.7.1 | MIT OR Apache-2.0 |
| command-exists | 1.2.9 | MIT |
| commander | 8.3.0 | MIT |
| follow-redirects | 1.16.3 | MIT |
| js-sha3 | 0.8.0 | MIT |
| memorystream | 0.3.1 | MIT (LICENSE e campo licenses do manifesto; lock sem license) |
| os-tmpdir | 1.0.2 | MIT |
| semver | 5.7.3 | ISC |
| solc | 0.8.28 | MIT wrapper; compilador subjacente GPL-3.0 |
| tmp | 0.0.33 | MIT |

Foundry/Anvil: licenca principal dual permissiva, nao auditoria de todos os crates compilados no binario. Solidity: usar ferramenta GPL independente nao torna automaticamente a saida GPL, mas isso nao decide a interpretacao do edital. Nao incorporar ferramentas, artefatos ou dependencias desse laboratorio na distribuicao. Referencias: https://github.com/foundry-rs/foundry ; https://github.com/argotorg/solidity ; https://www.gnu.org/licenses/gpl-faq.html .

## 4. Gate do edital e propriedade intelectual

Itens 9.4, 9.5 e 13.5: componentes da solucao declarados e permissivos. O gate tecnico dos manifestos/lockfiles atuais passou apos remocao de axe-core. O edital nao explicita excecao para ferramentas externas, infraestrutura e uso historico de ferramentas GPL/MPL. Interpretacao final reservada a GLINA. O participante optou por continuar sem enviar consulta formal; o escopo permanece nao confirmado e nao se afirma aprovacao. Nao redistribuir imagens, toolchains, binarios ou dados locais como parte do codigo fonte; nao exigir laboratorio EVM para avaliar a demo.

Codigo proprio: nenhum LICENSE aberto concedido, titularidade e regras de cessao/licenciamento dos itens 13.1, 13.1-A, 13.8 preservadas. Publicidade de repositorio nao equivale a licenca open source. Nao apagar avisos de terceiros. Uso de IA declarado no [kit de submissao](SUBMISSION_KIT.md#declaração-de-uso-de-ia). Nenhum resultado de licenca ou teste passado deve ser tratado como nova auditoria de seguranca, de origem de codigo ou conformidade juridica.

## 5. Reproducao

Apos npm ci e restore .NET em modo locked, execute na raiz:
```powershell
. .\dev-env.ps1
python tests/license_inventory.py
```
Para atualizar de forma deliberada: `python tests/license_inventory.py --write`, revisar o diff e executar novamente sem --write. O build de entrega verifica o inventario. Qualquer alteracao de dependencia exige atualizar os avisos e rever licenca antes de publicar.
