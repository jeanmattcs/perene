# Plano definitivo de entrega - Perene

Revisao 30/11/2026. Prazo oficial 04/12/2026 23h59 (Brasilia), meta interna 03/12. Escopo congelado D-6 medio. A fonte de estado e [RELEASE_READINESS](RELEASE_READINESS.md); este documento define ordem e aceite, nao declara tarefas concluidas. Nao adicionar IA em runtime, mercado secundario, mainnet, KYC real, microservicos ou nova arquitetura.

## P0 - candidato tecnico (engenharia)

| ID | Trabalho | Aceite e evidencia |
| --- | --- | --- |
| P0-01 | Consolidar documentos | Indice atual, rastreabilidade, API, modelo 025, inventario e links verificados; baseline registrado |
| P0-02 | Regressao final | Docker autorizado ativo; banco descartavel fresh 001-025 e replay 002-025; readiness 025; build Debug/Release, checks dominio e arquitetura; executar tests/certify.ps1 com todas as 43 suítes declaradas no runner atual; registrar contagens, logs e commit sem misturar baselines |
| P0-03 | Jornadas | A: registrar/alterar, convite, prova invalida e valida, parecer, portabilidade e resgate, dossie final; B: menor, impedimento e contestacao; outra sessao B para recebimento supervisionado completo. UI sem erros inesperados e sem acesso cruzado. Explicitar paises ficticios dos titulares/beneficiarios. |
| P0-04 | Acessibilidade e recuperacao | Fixtures da auditoria propria, browser-ui-audit.mjs no app, desktop/mobile, foco/teclado, contraste manual, 429/503. Nao afirmar equivalencia axe/WCAG. |
| P0-05 | Higiene de entrega | Auditar diff e historico Git por segredos/dados, licencas e atribuicoes, nenhum binario/local-data; executar gate de inventario e publish-local.ps1; registrar commit candidato. Rotacionar segredo se exposto; nao publicar antes de resolver. |

## P0 - entrega publica (bloqueia submissao)

| ID | Trabalho | Aceite e evidencia |
| --- | --- | --- |
| P0-06 | Repositorio publico | Repositorio inicial publicado em https://github.com/jeanmattcs/perene; validar commit candidato e acesso anonimo na entrega final |
| P0-07 | Deploy HTTPS | Host autorizado e independente; segredos fora do repo, banco privado, readiness, TLS valido, proxy e logs limitados, TTL/purge, backup/restore; sem EVM externo necessario |
| P0-08 | Demo publica | Testar de rede/contexto externo anonimo, sem login, conta, download ou setup; familias A/B e exemplo PDF; concorrencia 1/5/10 sessoes, isolamento, taxa e recuperacao; confirmar disponibilidade ate resultado |
| P0-09 | Apresentacao e plataforma | Slides publicos ou video <=3 min; testar todos links anonimamente; declarar IA e terceiros, dados ficticios, limites; revisar conduta e titularidade; preencher todos campos, confirmar selo Projeto enviado antes do prazo |

## Qualidade de produto (em paralelo; nao ampliar escopo)

| ID | Trabalho | Aceite |
| --- | --- | --- |
| Q-01 | Piloto humano | 3-5 voluntarios se possivel, protocolo HUMAN_TEST.md, observacoes anonimas, denominadores e tarefas; corrigir dificuldades reais; sem fabricar dados |
| Q-02 | Pitch | Problema -> registro -> beneficiario -> decisao -> recebimento ou bloqueio; mostrar PDF adulterado e parecer, sem jargao dominante |
| Q-03 | Revisao final | Contratos/diagramas e evidencias coerentes com commit; demonstrar duas familias e origem ficticia clara |

## Critério de parada e riscos

- P0-02 a P0-05: nenhuma falha bloqueante conhecida sem correcao; repetir testes afetados. Uma rodada falha nao e certificacao. Testar migrations em ambiente isolado, nao destruir dados locais.
- P0-06 a P0-09: dependem de autorizacao/destino e infraestrutura; sem esses links a solucao nao sera avaliada. O prazo oficial prevalece. Nao prometer deploy ou envio nao realizado.
- Licencas: gate direto revisado. Ferramentas externas e imagens nao vendorizadas; escopo do edital sem confirmacao formal, risco registrado. Decisao do participante: seguir desenvolvimento sem solicitar esclarecimento por email; nao declarar aprovacao da GLINA. Inventario interno das imagens nao executado enquanto Docker indisponivel.
- Q-01 exige pessoas reais. Se nao ocorrer, declarar ausencia e nao inventar metricas. Nao sacrificar gates eliminatorios por extensoes opcionais.
- Riscos de produto: excesso de passos/trocas de personagem, falta de clareza sobre pais de origem, interpretacao de integridade como validade legal, dossie final e recebimento supervisionado sem teste integral na UI atual.
- Rotina de continuidade: ler [indice](README.md), contrato afetado, [rastreabilidade](EDICT_TRACEABILITY.md) e este plano; alterar codigo apenas para lacuna definida; atualizar [BUILD_STATUS](BUILD_STATUS.md) com resultados reais e [RELEASE_READINESS](RELEASE_READINESS.md) com estado. Preservar historico.
