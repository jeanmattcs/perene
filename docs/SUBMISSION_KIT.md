# Perene — HackLab Glina 2026

**Desafio D-6 · Cartório Digital**

## Resumo

A Perene é uma plataforma de continuidade patrimonial que reúne a vontade do titular, a identificação dos beneficiários, a análise documental e as decisões necessárias para conduzir uma sucessão de maneira rastreável.

## O problema

Em uma sucessão patrimonial, localizar beneficiários e identificar a vontade do titular é apenas o início. Documentos, regras de diferentes jurisdições e autorizações precisam ser conciliados para que o patrimônio seja destinado corretamente.

Quando essas informações estão dispersas, famílias e instituições têm dificuldade para compreender o andamento do processo, identificar pendências e verificar o fundamento das decisões.

## A solução

A Perene conecta essas etapas em um processo digital. O titular registra beneficiários, percentuais e pessoas de confiança. Quando o evento sucessório é comunicado, os beneficiários são localizados e os documentos passam por revisão. O sistema combina as regras aplicáveis e produz um parecer que explica as condições de recebimento.

A conclusão depende de controles independentes e da situação de cada beneficiário. Se houver uma contestação, uma prova inválida ou uma restrição, o processo pode ser interrompido. Quando as condições são satisfeitas, é possível simular a portabilidade ou o resgate do patrimônio.

Os registros e comprovantes ficam organizados em um dossiê sucessório, permitindo consultar os fundamentos de cada decisão.

## Demonstração

A família Almeida apresenta uma sucessão com beneficiários adultos, incluindo portabilidade e resgate. A família Duarte apresenta situações que exigem proteção de menor, representação supervisionada e análise de impedimentos.

Os cenários são fictícios. A aplicação não realiza movimentações financeiras reais nem substitui a análise jurídica ou institucional.

## Tecnologia

A solução utiliza React, TypeScript, ASP.NET Core e PostgreSQL. O backend aplica regras determinísticas, autorização por perfil e transações atômicas. A integridade dos documentos pode ser conferida por SHA-256; os atos estruturados possuem assinatura ECDSA e vínculo com a trilha de auditoria.

[Arquitetura](ARCHITECTURE_CURRENT.md) · [Validação técnica](RELEASE_READINESS.md) · [Inventário de terceiros](THIRD_PARTY_INVENTORY.md)

## Declaração de uso de IA

O desenvolvimento da Perene contou com assistência do ChatGPT, inclusive na geração, implementação e revisão de código, além do apoio à pesquisa, arquitetura, documentação e testes. A aplicação não utiliza modelos ou serviços de IA em execução.

## Código-fonte

[github.com/jeanmattcs/perene](https://github.com/jeanmattcs/perene)
