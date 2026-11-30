# Perene — contrato de produto, UI/UX e arquitetura de informação

> Documento histórico de um baseline anterior. Para o estado vigente, consulte [o índice](README.md) e [a arquitetura atual](ARCHITECTURE_CURRENT.md).

28/11/2026 | Base técnica 0c39bd5 | Proposta de implementação, não UI já entregue.
Complementa DESIGN.md e UX_REFINEMENT.md históricos; em caso de divergência prevalecem edital, REQUIREMENTS R01–R16, invariantes de DOMAIN e este refinamento para apresentação. Não altera autorização do domínio.

## Posicionamento
Perene — O patrimônio continua. Infraestrutura de continuidade patrimonial internacional para instituições financeiras (B2B2C). A instituição coordena; titulares organizam; beneficiários recebem orientação e escolhem; pessoas de confiança confirmam fatos; operadores verificam e aprovam. Não é cartório jurídico, inventário digital completo, carteira cripto, gestor de ativos, produto oficial da Glina, nem promessa de redução de impostos/prazos legais. Sem IA no runtime. Integração institucional/white-label futura, não vendida como existente. Demo independente de Episyne/Nayatsu.
Mensagem principal: "Organize o futuro do seu patrimônio e acompanhe sua continuidade, respeitando pessoas, escolhas e regras." Evitar dramatização de luto, termos absolutos (100% seguro/garantido), percentuais de proteção, dashboards decorativos, gráficos sem decisão e linguagem cripto.

## Referências de experiência (pesquisa pública anterior; não testes autenticados)
Vanilla https://www.justvanilla.com/ — organização patrimonial, mapa familiar, lacunas; aplicar ao plano e preflight.
Empathy https://www.empathy.com/ — orientação em tarefas após perda; aplicar próxima ação e acolhimento.
Estateably https://www.estateably.com/ — casos, tarefas, documentos e distribuições; aplicar organização institucional.
Settld https://www.settld.care/ — comunicação e reaproveitamento de informações; aplicar inbox e acompanhamento.
Wise https://wise.com/ — transparência de custos, revisão antes de confirmar; aplicar opções financeiras neutras.
Itaú: orientação pública para falecimento de titular, documentação e autoridade; referência de contexto brasileiro, não substituição dos procedimentos.
W3C WAI https://www.w3.org/WAI/ — instruções claras, consistência e acessibilidade; metas abaixo, não conformidade já verificada.
Referências são princípios, não cópia de assets, identidade ou código. Não afirmar vantagem competitiva comprovada; validar hipóteses com participantes.

## Personas e jobs
| Perfil | Contexto / tarefa | Primeiro conteúdo | Não mostrar |
|---|---|---|---|
| Titular | 45–65+ ou investidor experiente, preparar família | posição e situação do plano, próxima ação | detalhes de ledger, painel operador |
| Beneficiário | pode desconhecer investimento, pouca experiência ou luto | convite sem saldo, orientação, próxima ação | valores antes de autorização; dados alheios |
| Pessoa de confiança | uso pontual, confirmar fato | referência mínima e confirmar/sinalizar dúvida | patrimônio, documentos pessoais alheios, aprovação financeira |
| Assessor | orientar e acompanhar | pendências por família e responsável | poderes de aprovação |
| Operador | revisar e decidir segundo regra | caso, pendência, evidência, parecer, prazo | bypass de política ou janela |
| Jurado | acesso anônimo, pouco tempo, quer verificar | escolha de jornada, contexto e ação | configuração, conta real, jargão |
Personas hipotéticas. Não exigir pessoas enlutadas/clientes reais no piloto.

## Sistema visual
Ink #142D29, Brand #245449, Canvas #F7F8F4, Surface #FFFFFF, Muted #53635C, Border #DDE4DD, Accent #DCE7CC, Success #176346, Attention #875512, Danger #A52D32. System sans, corpo 16px, labels 14px, títulos 28–36, números tabulares; grid 4/8/12/16/24/32/48, max 1120px, formulários 560px, raios 8–12. Uma ação principal por seção; cores semânticas com texto e ícone; sem gradientes decorativos/glass/IA stock. Mobile-first para titular/beneficiário, desktop produtivo para operador; reflow 320, 375, 768, 1440; toque 44px; foco visível, teclado, labels, aria-live para retornos, erros associados ao campo, prefers-reduced-motion. Verificar contraste AA e navegador alternativo; não declarar WCAG conformidade antes de auditoria.

## Arquitetura de informação (rotas-alvo, não endpoints existentes)
 / entrada e experiências; /titular visão geral; /titular/plano wizard beneficiários -> pessoas de confiança -> revisão e publicação; /titular/historico; /titular/preflight (P1).
 /beneficiario inbox; /beneficiario/caso acompanhamento, documentos e próximas ações; /beneficiario/decisao comparação e cotação; /beneficiario/comprovante.
 /guardiao solicitação e confirmação; /operacoes caso atual, pendências e ações por permissão; /operacoes/:id/auditoria; /sobre e /evidencias públicas sem dados de sessão.
 /mercado apenas P1, se implementado, autorizado e relevante. Operador e assessor têm visual semelhante com comandos diferentes.
 SPA única, browser history e fallback; preservar links atuais ?view=succession durante migração. Não criar painel cross-workspace para simular instituição: cada sessão tem uma família; lista institucional consolidada é futura. Seletor de papéis e relógio em barra de demonstração separada da navegação do produto. Alternância de papel rotaciona token no backend, nunca apenas troca estado do React. Reset confirmado; voltar à entrada sem apagar automaticamente.

## Projeção por perfil e estado
Backend retorna read model mínimo, nextAction (código/label/descrição/ator responsável), estado legível, checklist, timeline, allowedCommands, reasonRefs. Usar decisão atual e política versionada, não reproduzir regra no frontend. Projeção não concede autorização; comandos revalidam tudo sob lock. Beneficiário não pode receber saldo, cotas, identidade, dados alheios ou recibos antes do nível de verificação autorizado; auditar respostas JSON, não só esconder DOM. Guardião sem valores. Operador vê dados necessários; assessor leitura. Não misturar patrimônio de referência e saldo remanescente. Datas reais de auditoria e relógio fictício rotulados.
| Estado/condição | Mensagem e próxima ação |
|---|---|
| sem plano | Organize seu plano; publicar versão após revisão |
| convite novo | Existe uma solicitação; confirme sua identidade; sem saldo |
| convite expirado/usado | Solicite novo convite ou retome sessão autorizada |
| evidência pendente | Apresente comprovante fictício específico; status enviado/em revisão/aprovado/rejeitado |
| quórum incompleto | Aguardamos confirmações; guardião apenas confirma ou sinaliza dúvida |
| revisão de regra | Explique país/versão/condição, quem age e alternativa permitida |
| janela | Prazo de contestação até data simulada; sem aprovação prematura |
| READY | Escolha/valide saída conforme responsabilidade; cotação não é execução |
| ON_HOLD | Explique impedimento; nenhuma saída pendente é movimentada; preservar liquidações anteriores |
| PARTIALLY_SETTLED | Mostrar recibos concluídos e pendências separadas |
| SETTLED | Comprovantes e histórico somente leitura |
| REVOKED | Instrução revogada; valores já executados preservados; não prometer reversão |
| 409/429/erro de rede | Mensagem contextual, recarregar/retry conforme Retry-After; preservar rascunho; não repetir operação cegamente |
Toda tela responde: onde estou? o que preciso fazer? o que vem depois? Quando nada cabe ao usuário: "Você não precisa fazer nada neste momento." Não prometer prazo externo.
Terminologia: claim=solicitação; guardian=pessoa de confiança; quorum=confirmações necessárias; evidence=comprovante; policy review=análise das condições; settlement=conclusão; portabilidade=manter o investimento; redemption=resgatar; ledger=histórico de movimentações; hash=código de verificação; preflight=revisão preventiva. Detalhes técnicos sob demanda.

## Cenários oficiais (fixar fatos do backend)
A estrutura é Aster em ambos. A Almeida: Helena titular em Aster, 24.000 cotas a USD 10, Clara AST 60% (14.400) e Miguel MER 40% (9.600), inicialmente desconhece posição. AST 7 dias, MER 15 e residência adicional. Manter posição 14.400 cotas (referência USD 144.000, não dinheiro creditado); resgate Miguel bruto USD 96.000, 5% USD 4.800, líquido USD 91.200. B Duarte: Rafael titular Meridian, estrutura Aster, 38.000 cotas, Lia 15 anos MER 19.000 e Theo adulto SOL 19.000. P0 SOL sem política ativa (revisão, não negação explícita); MER menor sem recebimento direto; disputa bloqueia saídas pendentes. P1 SOL ativa vedará recebimento conforme configuração, representação supervisionada só após validação. Não alterar fatos para tornar demo conveniente.
Escolha financeira neutra: duas opções com igual destaque, nenhuma pré-marcada, diferença entre cotas e caixa, custo/carência/validade e destino. Valores reais do servidor, cotação expirada reemitida. Comprovante após commit apenas; simulação sem impostos/outros custos.
Preflight P1: "O que já está preparado / O que precisa de atenção"; condição, fonte e ação; sem pontuação arbitrária, sem parecer autorizativo.

## Implementação frontend
Manter React/Vite/CSS, features registry/succession + views por papel, design tokens e componentes básicos (Shell, NextAction, Timeline, Status, EvidenceChecklist, FinancialComparison, Receipt, DemoBar). api/client compartilhado: erros, sessão, retry explícito. Não introduzir state manager ou novo framework por conveniência. Carregamento, vazio, erro, expiração, revisão, conflito, confirmação destrutiva e acessibilidade testados. Backend read models antes de renderização; revisar vazamento no payload. Exibir detalhe técnico por disclosure; ações de demo destacadas como simuladas.

## Aceite UX (metas, não resultados)
Identificar próxima ação, motivo do bloqueio, líquido e distinção confirmação/autorização >=90% na amostra; cadastro mediana <=3 min; zero erro crítico financeiro; zero overflow a 320/375/768/1440. Teclado, foco, leitores de tela básicos, contraste, regressão desktop/mobile, navegador alternativo. Participantes 3–5 mínimo operacional, 6–10 se viável; consentimento, identificadores anônimos, sem documentos/histórias reais. Medir tarefas sem ajuda e registrar ajuda, erros, abandono e compreensão; baseline manual pareado com ordem alternada quando viável. Zero resultados humanos registrados até o baseline. Não atribuir a automação como humano.
