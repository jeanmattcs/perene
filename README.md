# Perene

**Cartório digital para continuidade patrimonial.**

A Perene organiza a sucessão de um patrimônio, desde o registro da vontade do titular até o recebimento pelos beneficiários. Reúne instruções versionadas, análise documental, regras de diferentes jurisdições e autorizações financeiras em um processo rastreável.

Desenvolvida para o desafio D-6 do HackLab Glina 2026.

## O produto

- Registro de beneficiários e distribuição patrimonial, com histórico de alterações.
- Comunicação do evento sucessório, convites e conferência de documentos.
- Pareceres fundamentados em regras jurisdicionais e evidências.
- Proteção de beneficiários menores, contestação e revisão independente.
- Portabilidade e resgate simulados, com comprovantes verificáveis.

## Como funciona

```mermaid
flowchart LR
    A[Registro da vontade] --> B[Identificação e documentos]
    B --> C[Análise das regras]
    C -->|Elegível| D[Autorização e recebimento]
    C -->|Pendência| E[Revisão ou impedimento]
    D --> F[Dossiê sucessório]
    E --> F
```

## Demonstração e apresentação

- [Aplicação pública](https://perene-demo-njrv.onrender.com/)
- [Apresentação em slides](https://perene-demo-njrv.onrender.com/?view=pitch)
- [Comparação jurisdicional](https://perene-demo-njrv.onrender.com/?view=jurisdictions)
- [Experiências dirigidas](https://perene-demo-njrv.onrender.com/?view=experiences)

A demonstração dispensa cadastro, dados pessoais e instalação. Aster, Meridian e Solaris são fictícios. O titular Almeida está em Aster, Duarte em Meridian; a estrutura patrimonial é Aster nos dois casos. A comparação de vigências usa o mesmo motor de domínio, com uma revisão hipotética exclusivamente em memória e sem autorizar operações. O ambiente gratuito pode precisar despertar após inatividade.

## Executar localmente

Requisitos: Windows PowerShell, .NET SDK 10.0.404, Node.js, npm e Docker Compose. Python 3 é utilizado nos testes.

```powershell
.\start-local.ps1
```

Acesse [localhost:5080](http://localhost:5080/). Na página inicial, conheça a proposta, explore os serviços, escolha uma jornada completa ou abra uma das experiências independentes. As sessões são fictícias; iniciar outra família exige confirmação quando já há uma sessão ativa. A demonstração pública está disponível no link acima.

## Tecnologias

React, TypeScript, ASP.NET Core (.NET 10), PostgreSQL 17 e Docker Compose. A arquitetura utiliza um monólito modular, regras determinísticas, transações atômicas e mecanismos criptográficos de integridade documental.

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [Produto](docs/PRODUCT.md) | Escopo, papéis e jornadas |
| [Arquitetura](docs/ARCHITECTURE_CURRENT.md) | Componentes, responsabilidades e decisões |
| [Regras de engenharia](docs/ENGINEERING_CONTRACT.md) | Invariantes, estados e controles |
| [API](docs/API_CONTRACT.md) | Contratos HTTP |
| [Modelo de dados](docs/DATA_MODEL.md) | Entidades e migrations |
| [Desenvolvimento](docs/DEVELOPMENT.md) | Execução, testes e operação |
| [Validação](docs/RELEASE_READINESS.md) | Evidências e limitações |
| [Dependências e licenças](docs/THIRD_PARTY_INVENTORY.md) | Componentes de terceiros |
| [Índice completo](docs/README.md) | Referência técnica |

## Escopo

A Perene é um protótipo com pessoas, documentos, ativos e jurisdições fictícias. Não realiza transações financeiras reais nem substitui procedimentos jurídicos. O código-fonte não possui licença aberta própria; as licenças de terceiros estão preservadas no [inventário](docs/THIRD_PARTY_INVENTORY.md).
