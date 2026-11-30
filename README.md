# Perene

**Sua vontade permanece. Seu patrimônio encontra o destino certo.**

A Perene é um protótipo de cartório digital para continuidade patrimonial, desenvolvido para o desafio D-6 do HackLab Glina 2026 (nível médio). Ajuda famílias e instituições a organizar a sucessão de um patrimônio, identificar beneficiários, explicar as condições de recebimento e preservar o fundamento de cada decisão.

> Demonstração educacional: pessoas, jurisdições, documentos e ativos fictícios. Não realiza transferências reais, não substitui cartório ou aconselhamento jurídico e não usa IA no runtime.

## Experimente o produto

Ambiente de desenvolvimento: [http://localhost:5080/](http://localhost:5080/). Funciona somente no computador que executa o projeto. **Código-fonte público:** [GitHub](https://github.com/jeanmattcs/perene). A demonstração pública ainda está pendente.

Escolha uma família e clique em **Começar**. As dicas são opcionais: ambos os modos utilizam o mesmo produto, sem aprovação automática. Troque de personagem para experimentar as responsabilidades de cada participante.

| Família | O que observar |
| --- | --- |
| Almeida | Dois beneficiários adultos; identificação, decisões fundamentadas, manutenção de 14.400 cotas para Clara e resgate simulado de USD 91.200 líquidos para Miguel no cenário de referência. |
| Duarte | Proteção de beneficiária menor, representação supervisionada, impedimento de recebimento direto e bloqueio por contestação. |

Em [Verificar documento](http://localhost:5080/?view=verify), confira um PDF registrado e teste a alteração de um byte sem download. Você também pode baixar e editar um arquivo por conta própria. Na sucessão, os documentos fundamentam os pareceres e o dossiê reúne os registros autorizados.

## Como a Perene funciona

1. **Registrar a vontade:** beneficiários, distribuição e pessoas de confiança, com histórico de versões.
2. **Proteger o processo:** comunicar o evento, localizar beneficiários, revisar comprovantes e obter confirmações independentes.
3. **Explicar a decisão:** avaliar regras de jurisdições fictícias, identificar pendências e preservar o fundamento do parecer.
4. **Concluir com segurança:** respeitar prazos e autorizações, simular portabilidade ou resgate e emitir comprovantes verificáveis.

```mermaid
flowchart LR
    A[Vontade registrada] --> B[Evento e identificação]
    B --> C[Análise fundamentada]
    C -->|Condições atendidas| D[Autorizações e recebimento]
    C -->|Pendência ou impedimento| E[Revisão ou bloqueio]
    D --> F[Dossiê e comprovantes]
    E --> F
```

## Engenharia

| Camada | Tecnologia |
| --- | --- |
| Interface | React 19, TypeScript, Vite |
| Backend | ASP.NET Core / .NET 10, C# |
| Persistência | PostgreSQL 17, migrations SQL 001–025 |
| Integridade | SHA-256, ECDSA P-256 para conteúdo estruturado, auditoria encadeada e ledger transacional |
| Entrega | Docker Compose e Caddy HTTPS em laboratório local |
| Âncora opcional | Solidity e worker C# em EVM local; não depende de blockchain pública |

Monólito modular com regras de domínio separadas de I/O, autorização por perfil, isolamento por workspace, revalidação sob lock e transações atômicas. O PDF é uma cópia registrada, não uma assinatura PAdES. A verificação de integridade não comprova autenticidade de certidões governamentais.

## Executar localmente

Pré-requisitos: Windows PowerShell, .NET SDK 10.0.404 (fixado em `global.json`), Node.js/npm compatíveis com o lockfile, Docker Desktop com Compose e Python 3 para testes. Configure `DOTNET_ROOT` ou `PERENE_DEV_HOME` quando necessário.

```powershell
.\start-local.ps1
```

O script prepara o PostgreSQL local, aplica migrations, provisiona a conta restrita de runtime, instala dependências, compila e inicia a API. Abra [localhost:5080](http://localhost:5080/). Não exponha diretamente as portas de desenvolvimento (5080/55432).

Para reproduzir testes e usar o laboratório HTTPS, consulte [execução e validação](docs/DEVELOPMENT.md). Para a âncora opcional, consulte [contracts/README.md](contracts/README.md).

## Evidências e documentação

| Documento | Conteúdo |
| --- | --- |
| [Produto e jornadas](docs/PRODUCT.md) | Problema, proposta de valor, papéis, cenários e escopo |
| [Arquitetura atual](docs/ARCHITECTURE_CURRENT.md) | Componentes, dados, segurança e decisões |
| [Validação e entrega](docs/RELEASE_READINESS.md) | Resultados observados, requisitos e pendências |
| [Desenvolvimento](docs/DEVELOPMENT.md) | Setup, testes, estrutura e operação local |
| [Kit de submissão](docs/SUBMISSION_KIT.md) | Roteiro de apresentação e checklist do edital |
| [Índice completo](docs/README.md) | Documentação vigente, contratos e histórico de decisões |

Última regressão integral registrada: **41/41 suítes** em 28/11, antes das extensões de PDF e dossiê. As extensões tiveram regressões dirigidas; as jornadas Almeida orientada e Duarte livre passaram em navegador no checkpoint de 29/11. Esses resultados não equivalem a auditoria externa, WCAG integral ou validação humana. Consulte os limites no estado de entrega.

## Transparência

O uso de IA no desenvolvimento, incluindo geração e revisão de código, está descrito na [declaração de desenvolvimento](docs/SUBMISSION_KIT.md#declaração-de-uso-de-ia). O inventário de terceiros está em [THIRD_PARTY_INVENTORY.md](docs/THIRD_PARTY_INVENTORY.md).

Não publique segredos, dados locais ou credenciais. Não há integração financeira real, IAM institucional, implantação pública ou âncora em testnet pública nesta versão. Não há licença de distribuição final definida no repositório; a escolha depende de autorização do titular e das condições do edital.

### Continuidade da engenharia

[Contrato de engenharia](docs/ENGINEERING_CONTRACT.md) | [Contrato API](docs/API_CONTRACT.md) | [Modelo de dados 025](docs/DATA_MODEL.md) | [Rastreabilidade D-6](docs/EDICT_TRACEABILITY.md) | [Plano de entrega](docs/FINAL_DELIVERY_PLAN.md). Consulte estes documentos e o indice vigente antes de alterar regras, rotas ou migrations.
