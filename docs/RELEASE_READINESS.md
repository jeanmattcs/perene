# Validação técnica

Resultados de execução registrados em 28 e 29 de novembro de 2026. As rodadas correspondem a versões distintas do protótipo.

| Área | Resultado observado | Escopo |
| --- | --- | --- |
| Regressão de integração | 41/41 suítes | Schema 022, anterior às extensões de PDF e dossiê |
| Domínio e aplicação | 36/36 verificações | Mesma rodada |
| PDF registrado | 4/4 e 2/2 suítes dirigidas | Integridade, isolamento e retenção; grupos sobrepostos |
| Dossiê | 5/5 suítes dirigidas | Fundamentos históricos e autorizações |
| Navegador | Almeida orientada e Duarte livre | Almeida concluída; Duarte até contestação |
| Interface | 21 estados sem violações detectadas pelo axe na rodada anterior | Não constitui conformidade WCAG; ferramenta removida posteriormente |
| Infraestrutura local | 336 operações sem falhas observadas | Carga curta em fases de 1, 5 e 10 sessões; não representa capacidade de produção |
| HTTPS e recuperação | Exercitados em laboratório local | Certificado local e backup/restore em ambiente controlado |

## Rodada integrada de 03/12/2026

22/22 verificações de jornada, 33 inspeções estruturais/responsivas e 9/9 suítes dirigidas de integração aprovadas. Inventário de licenças e builds aprovados. Ver [Jornada do usuário](USER_JOURNEY.md) para o escopo exato. Não constitui regressão integral ou conformidade WCAG.

## Limites de certificação

A documentação e os inventários de dependências foram verificados estaticamente. A regressão integral com schema 025 e a nova auditoria de acessibilidade na aplicação ainda não foram concluídas. O runner de integração declara 45 suítes. Os testes automatizados não substituem testes com usuários reais.

A publicação inicial do código-fonte está concluída. A demonstração pública foi implantada em 04/12 no Render. Na versão 497b815, passaram 23 verificações de jornada, 3 de proteção e 5 de conclusão sucessória pelo endereço público. A submissão oficial ainda não foi confirmada.

Para reprodução, consulte [Desenvolvimento](DEVELOPMENT.md). Os registros de execução anteriores permanecem no histórico Git.

## Rodada pública de 04/12/2026 — ampliação da demonstração

Candidato efetivamente implantado: `3ceefc326b2330951475c79b37948214290c7780`. Deploy Render `dep-dc9jt559fdbs73a88bkg`, live às 19:29:14 (Brasília). [Aplicação pública](https://perene-demo-njrv.onrender.com/).

| Verificação | Resultado | Escopo |
| --- | --- | --- |
| Domínio | 36/36 | Executados localmente na versão candidata |
| Build .NET | Aprovado | Release, 0 erros e 0 avisos |
| Build TypeScript/Vite | Aprovado | 113 módulos |
| Dependências | Aprovado | 106 entradas npm, 56 instaladas, 32 runtime; 3 pacotes NuGet únicos, 6 lockfiles; avisos conferidos |
| Diferenciais | 20/20 | Browser/HTTP público: jurisdições, vigência hipotética isolada, slides, duas famílias, tentativa de contato, canal alternativo e privacidade |
| Jornada simplificada | 23/23 | Browser público: registro, troca explícita de papel, revisão, autorização financeira, recebimento, PDF e retomada |
| Proteções de valor | 3/3 | Browser público: prevenção, contestação e supervisão |
| Dossiê final | 5/5 | Browser/API público: duas modalidades concluídas e isolamento de beneficiários |
| Layout | Aprovado nas telas medidas | 1440 e 390 px, sem overflow horizontal observado |
| Total público | 51/51 | Verificações dirigidas, não 51 suítes independentes |

Os logs e as capturas da rodada foram gravados em `D:/PereneDev/render-final-acceptance` (fora do Git). Reproduzir em frontend com `PERENE_BROWSER_BASE=https://perene-demo-njrv.onrender.com`, navegador Chromium disponível e `node browser-differentials.mjs`, `node browser-simplified.mjs`, `node browser-value.mjs`, `node browser-dossier-outcome.mjs`.

Não foram realizados testes humanos, teste de carga pública, auditoria WCAG integral nem regressão integral de todas as 45 suítes. A apresentação web da rodada histórica foi removida por decisão da equipe. A publicação não confirma submissão oficial. A versão hipotética do comparador não é inserida no banco e não modifica sessões. O painel de administração de regras reais e a revisão jurídica permanecem fora do protótipo.
