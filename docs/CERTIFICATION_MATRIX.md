# Matriz de evidência — gate técnico para piloto local

> Evidência datada: os resultados abaixo pertencem aos baselines indicados. Consulte [estado de entrega](RELEASE_READINESS.md) para a síntese atual.

Data 28/11/2026. Base normativa: notas DOMAIN/VALIDATION/ENGINEERING anteriores preservadas; implementação .NET durante janela. Não é certificação independente, garantia de segurança universal ou confirmação da organização. O gate de submissão pública e o piloto humano são separados.

## Resultados medidos
- C#/.NET 10.0.404: build 0 erros/avisos; 20/20 grupos de domínio (inclui 1.000 distribuições geradas com seed).
- PostgreSQL 17.11: 24 tabelas, schema_migration 002–005; 004 reaplicada com sucesso. Conta de runtime restrita.
- Regressão 9/9 suítes com runtime restrito: security 3/3, registry 7/7, succession 9/9, edge 9/9, settlement 5/5, guard (3 modos × 3/3) e financial_edges 4/4; grupos sobrepostos. Evidência local-data/cert-20261128-100045.
- Corridas de disputa: 3/3 suítes com runtime restrito, simultânea e ambas ordens; evidência local-data/cert-20261128-100222.
- Testes de privilégio: 5 operações SQL proibidas efetivamente rejeitadas; runtime sem superuser/createdb/createrole, não pode modificar opinião, política, auditoria ou apagar ledger/ordem. Admin de testes separado; possibilidade de compromisso do administrador permanece. Papel de simulação alternável dentro de workspace, não autenticação de pessoas reais.
- Injeção de falha em auditoria no momento de execução: rollback de saldo, ordem e lote. Insuficiência de reserva também rollback. Adulteração de facts_text de fixture persistida: verificador falhou; fixture restaurada.
- Vite atualizado 7.2.2 -> 7.3.8 após advisory high. npm audit zero vulnerabilidades conhecidas após correção; NuGet lista sem pacotes vulneráveis nas fontes consultadas. Lockfile 73 entradas: 68 MIT, 1 ISC, 3 Apache-2.0, 1 BSD-3-Clause; Npgsql 10.0.0 PostgreSQL License. Isso não cobre sistema operacional, binários nativos/termos do navegador, ferramentas/compiladores, runtime third-party notices, nem a interpretação do edital.
- Benchmark curto local antes de última restrição de runtime: 1 sessão p95 read 154.5ms / command 129.94ms; 5 sessões 192.68/68.94ms; 10 sessões 28.68/63.51ms. 64 leituras e 32 comandos, p95 nearest rank, amostra pequena, loopback, pool 5. RSS inicial 62.62 MiB, final/pico 72.61 MiB, CPU acumulada 2.438s. Não é ensaio sustentado 10 min ou benchmark de VPS. local-data/performance-smoke.json.
- Chromium desktop/mobile primeira rodada 2/2 (A exigiu pacing devido 429; B passou). Etapas repetitivas de prova/quórum via API, interação de registro, evento, escolha, aprovação, cotação e comprovantes A; bloqueio e layout mobile B. Capturas local-data/browser-evidence-A/B. Não equivale a teste humano ou integral sem assistência.
- 0 participantes humanos até este relatório. Roteiro docs/HUMAN_TEST.md e planilha local-data/human-observations.csv vazia.

## Rastreamento T01–T46
Estado PASS = cenários especificados observados, não prova de ausência de bugs. PARCIAL = evidência incompleta ou subtarefas ainda não testadas. P1 = não exigido para piloto P0 nesta entrega, não certificado.

| ID | Estado | Evidência ou lacuna |
|---|---|---|
| T01 | PASS | registro 60/40 e maior resto |
| T02 | PASS | negativos, zero, 99/101%, duplicados |
| T03 | PASS | versão velha e publicação simultânea |
| T04 | PASS | duas comunicações concorrentes 201/409 |
| T05 | PASS | uso único, expiração, reemissão, inbox sem saldo |
| T06 | PASS | óbito ausente impede confirmação/parecer |
| T07 | PASS | identidade rejeitada impede elegibilidade |
| T08 | PASS | revisões individual/compartilhada e invalidação |
| T09 | PASS | um voto não basta |
| T10 | PASS | dois distintos confirmam, não liquidam |
| T11 | PASS | duplicata simultânea 200/409 |
| T12 | P1 | substituição de guardiões não implementada |
| T13 | PASS | AST adulto com provas |
| T14 | PASS | MER sem residência bloqueia |
| T15 | PASS | MER residência e 15 dias |
| T16 | PASS | menor MER sem representação bloqueado |
| T17 | P1 | conta supervisionada exigida no parecer, execução ainda vedada |
| T18 | PARCIAL | SOL desconhecida fail-closed HTTP; política SOL ativa negada apenas domínio |
| T19 | PASS | 14.400 cotas portadas, caixa zero |
| T20 | PASS | US$ 96.000 bruto/4.800 taxa/91.200 líquido |
| T21 | PASS | maturidade exata, taxa zero, liquidação real no banco |
| T22 | PASS P0 | expiração, preço e escolha alterados; destino direto vinculado |
| T23 | PASS | reserva insuficiente com rollback, quantidade fixada pelo snapshot |
| T24 | PASS amostra | 20 pareceres supersedidos reconstruídos por oracle Python independente |
| T25 | PASS | adulteração de fato persistido detectada contra cabeça original |
| T26 | PASS | antes/exatamente no limite/depois |
| T27 | PASS | disputa bloqueia todas saídas pendentes |
| T28 | PASS | revogação antes de execução, sem débito |
| T29 | PASS | mesma chave e chaves diferentes concorrentes; uma ordem |
| T30 | PASS | disputa/revogação versus execute, corrida e ambas ordens |
| T31 | PASS | chave igual e quote distinta -> 409 |
| T32 | PASS | resolução e mudança de evidência invalidam autorização |
| T33 | PARCIAL/P1 | nova configuração SOL em domínio; ativação/versionamento no fluxo não certificado |
| T34–T39 | P1 | mercado e vínculo cambial não implementados |
| T40–T41 | P1 | preflight não implementado |
| T42 | PARCIAL | leitura/mutação cruzada e vários papéis; matriz exaustiva não rodada |
| T43 | PARCIAL | JSON, null, CSRF, origem, cookie, 429 observados; análise completa de logs/payloads e proxy pendente |
| T44 | PARCIAL | A via Chromium desktop com setup HTTP, sem teste humano/fluxo integral |
| T45 | PARCIAL | B via Chromium mobile com bloqueio e sem saída; humano pendente |
| T46 | PASS | reset revoga sessão antiga; outra intacta; expiração negada |
| AN01–AN06 | P1 | âncora testnet não implementada nem certificada |

## Invariantes
I1 PASS (versão/alocação); I2 PARCIAL (autorização contextual, matriz exaustiva pendente); I3 PASS (quórum e revisões); I4 PASS nos cenários de execução/disputa/revogação/prazo/política; I5 PASS (replay, unicidade e duas chaves paralelas); I6 PASS (conservação e rollback nos lotes observados); I7 PASS nos bloqueios P0, destino supervisionado P1 não executável; I8 PASS nos commits/rollback/tamper locais, sem garantia DBA/âncora; I9 PASS nos cenários cruzados/reset, não prova exaustiva; I10 PASS lotes por ativo e conciliação de contas. Nenhum saldo real.

## Gate
Piloto humano local possível após a última regressão/browser concluírem. Não declarar P0 integralmente certificado; cobertura residual acima, benchmark sustentado, revisão de produção, publicação e admissibilidade/licenças da organização ainda abertos. Sem testnet, mercado ou preflight. Nenhuma nota estimada apresentada como resultado. A janela de teste é fictícia e a operação de revogação preserva as liquidações anteriores. 


## Fechamento do gate técnico local
- Suítes adicionais: escolha/idempotência 2/2 e rate limiter 1/1 (cert-20261128-100340); 20 tentativas proibidas em 18 rotas, nenhuma mutação, authorization_matrix 1/1 (cert-20261128-100407).
- T22: mudança de ação revoga aprovação anterior; nova aprovação/cotação necessárias, quote antiga negada. Destino direto vinculado ao beneficiário; nenhuma representação financeira P1. T29: duas chaves distintas concorrentes 201/409; uma ordem. T24: reconstrução independente em Python de 20 pareceres supersedidos persistidos, confronto de digest dos fatos, versões, resultado/regras, ator e auditoria (historical_replay.py). T42: 20 tentativas proibidas em 18 rotas, leituras restritas e isolamento; não todas combinações. T43: limite de criação de sessão 6/10 min, 7ª 429 JSON e Retry-After; análise de logs/proxy ainda não completa.
- Browser final restrito: 2/2 com código de saída 0 confirmado pelo processo. A desktop e B mobile; sessão A sobrevive à troca entre instâncias da API (mesmo DB, sem relaxar rate limiter). Primeira repetição por Start-Process registrou sucesso e stderr vazio mas wrapper não confirmou ExitCode; corrigido com execução direta. Capturas finais em local-data/browser-evidence-A e B. Teste humano não executado e parte do setup de provas via API.
- 15/15 execuções de suítes HTTP (9 regressão + 3 disputa + 2 escolha/rate + 1 autorização), 20/20 grupos domínio, 20 pareceres históricos, 5 negações SQL, 2/2 browser. Contagens sobrepostas, não equivalem a 52 cenários únicos ou cobertura percentual.
- Gate: **liberado para piloto humano local com dados fictícios**, não para produção/submissão. P1 e testes AN01–AN06 pendentes. P0 técnico: fluxos centrais executáveis; resta validação humana, revisão de logs, matriz completa de permissão/privacidade, limites e limpeza TTL de dados, carga sustentada, operação de deploy e regras/termos do edital. Nenhuma aprovação legal ou humana inferida.



## Regressão da arquitetura revisada

23/23 domínio; 16/16 suítes HTTP em runtime restrito, inclusive arquitetura (ordem sem lote, lote vazio/desequilibrado, mudança ABA de preço, proteção terminal, manutenção TTL controlada); 2/2 Chromium Release, CSP. Schema limpo e reaplicação aprovados. Ver ARCHITECTURE_CURRENT.md e evidências locais cert-20261128-101702. Mantêm-se lacunas P1, piloto humano e deploy/edital.


## Regressão do controle de quatro olhos

27/27 domínio, 23/23 suítes HTTP distintas em três lotes, 2/2 Chromium, fresh 001–011 e replay 002–011. H01–H07/H09 nos cenários diretos; H08 e H10 integral pendentes. Evidências e lacunas em BUILD_STATUS.md e HUMAN_AUTHORIZATION_V1.md. Nenhum teste humano ou dinheiro real.


## R12/H08 e AN02 local — evolução 28/11

29/29 domínio, 31/31 suítes HTTP (23 existentes + 8 de representação), 20/20 replay, Chromium mobile de representação aprovado; instalação limpa 001–012 e replay 002–012. H08 testado no cenário supervisionado; H10 integral ainda pendente. AN02 local EVM aprovado, não testnet pública. Evidências e limites em BUILD_STATUS.md e SUPERVISED_REPRESENTATION_V1.md.


## Regressão da âncora local e experiência guiada

33/33 suítes HTTP, 29/29 domínio, 20/20 replay, 2/2 Chromium guiados simultâneos no mesmo IP, fresh 001–013 e replay 002–013 aprovados. AN01–AN06 exercitados no escopo EVM local, não rede pública. Ver BUILD_STATUS.md, ANCHOR_INTEGRATION_V1.md e JURY_RED_TEAM_V1.md. H10 integral e testes humanos/carga/deploy seguem pendentes.


## Retenção e página de evidências

2/2 suítes selecionadas em schema 015, retenção de resgate supervisionado com lease de âncora protegida, browser evidence 4/4 e reteste HTTPS/restore. Última regressão integral continua 33/33 em b5a88ed; 34 suítes cadastradas atualmente. Estado consolidado em RELEASE_READINESS.md.


## Backend V5

38/38 suites, 32/32 domain/application checks, 20/20 historical replay. New suites exact_settlement_db, account_reconciliation, live_settlement_db, payload_privacy; schema 018 fresh/replay and HTTPS laboratory restore passed. See BACKEND_SECURITY_V5.md and BUILD_STATUS.md for scope and limits.

## Estado do candidato schema 025 (30/11/2026)

A matriz T01-T46 e os incrementos acima permanecem evidencias historicas; nao transformar PASS anterior em PASS do candidato. O runner atual tests/certify.ps1 e a fonte da lista de suites. O runner atual declara 43 suítes (contagem estática; não executadas nesta revisão). A última regressão integral registrada é 41/41 em schema 022; os testes PDF/dossie posteriores sao dirigidos e sobrepostos. A nova verificacao de acessibilidade usa fixtures proprias Playwright, nao equivale a axe.

| Gate atual | Estado | Evidencia necessaria |
| --- | --- | --- |
| Fresh/replay ate 025 | Pendente | Banco descartavel, readiness, logs |
| Regressao integral | Pendente | Todas as suites do runner, baseline, contagem e exit code |
| Checks Domain/Application | Reexecutar/registrar | Resultado e commit candidato |
| UI Almeida e Duarte | Evidencia anterior parcial | A com dossie final; B com bloqueio e outra sessao supervisionada integral |
| Auditoria de UI atual | Fixtures passaram; app pendente | Execucao browser-ui-audit e verificacao manual |
| Licencas declaradas | Gate aprovado | Inventario reproduzivel; escopo externo ressalvado |
| Validacao humana e demo publica | Pendente | Observacoes reais e teste anonimo |

Ver [rastreabilidade](EDICT_TRACEABILITY.md), [plano de entrega](FINAL_DELIVERY_PLAN.md) e [estado vigente](RELEASE_READINESS.md). Nenhuma certificacao de runtime foi executada nesta revisao documental.
