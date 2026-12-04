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
