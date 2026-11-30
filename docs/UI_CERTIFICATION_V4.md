# Certificação da interface V4 — 28/11/2026

> Evidência datada: os resultados abaixo pertencem aos baselines indicados. Consulte [estado de entrega](RELEASE_READINESS.md) para a síntese atual.

Escopo: versão NHS App adaptada à Perene, sem alteração do backend. Testes reais em Edge Chromium, Playwright e axe-core 4.10.3 (dependência de desenvolvimento). Não equivale à certificação formal de conformidade WCAG nem ao teste humano.

## Resultados
- Build TypeScript/Vite e formatação: aprovados.
- Jornada guiada Almeida desktop: 81 respostas API; Duarte mobile: 63; zero erros não injetados.
- Modo livre Almeida: 114 respostas, recebimentos e auditoria; Duarte: 64, contestação e bloqueio; zero erros.
- Caixa de entrada e revisão: 105 respostas, privacidade antes da identificação, documento incompleto rejeitado, documento correto aprovado.
- Limitação 429 injetada na criação/revisão: recuperação e preservação de sessão aprovadas.
- Evidências anônimas e navegação por teclado: 320, 375, 768 e 1440 px, sem sessão/API.
- Verificação pública original/adulterado, termo, QR, PDF e isolamento: aprovados na V4 antes das correções de acessibilidade.
- Axe-core: 18 verificações de página/estado (320 e 1440 px); inicialmente 3 ocorrências em 3 verificações: contraste insuficiente 4,24:1 em descrição do menu selecionado (2) e alvo de impressão parcialmente encoberto (1). Após correção, zero violações detectadas e zero overflow horizontal. Quatro verificações de contraste inconclusivas exigem exame manual; não contam como aprovadas. Resultados locais em local-data/ui-audit/axe-results.json. CSP ignorada apenas pelo contexto de teste para injetar axe; servidor não alterado.
- Recuperação 503 injetada no GET de documento: decisão fica desabilitada até carregamento/verificação, novo GET funciona, jornada continua. Seleção de personagem não altera sessão antes de confirmar; teclado, foco no conteúdo, voltar/avançar do navegador aprovados.

## Correções de UX
Confirmação explícita de personagem, recuperação do carregamento e verificação de documentos, feedback de erro em consulta do processo, foco na área de conteúdo, contraste de descrições, ações de impressão separadas no mobile, título objetivo do registro. A navegação por seções foi mantida e o pitch continua fora da SPA.

## Limites
Não testadas todas as combinações de estados/personagens e todos os critérios WCAG 2.2 AA. Pendentes quatro análises manuais de contraste apontadas pelo axe, leitores de tela, testes de compreensão com jurados/idosos/pessoas em luto e validação humana em todos os fluxos. Nenhuma avaliação humana inventada. Sem deploy público.
