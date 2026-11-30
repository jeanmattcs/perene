# Simplificação da jornada — V1 (29/11/2026)

> Registro da simplificação de 29/11, não resultado de piloto humano. O roteiro atual está em [produto](PRODUCT.md) e [plano de entrega](FINAL_DELIVERY_PLAN.md).

## Pesquisa de referências
Pesquisa nas páginas públicas dos projetos, não teste integral de todos os protótipos:
- After Me (Chainlink Spring 2021): https://devpost.com/software/after-me-jxwl3s — a descrição começa pela criação da vontade, herdeiros, patrimônio e prazo. A página detalhada não abriu na consulta; análise limitada ao resultado indexado.
- BridgeCare (CRC Hacks): https://devpost.com/software/bridgecare-6cvrgl — documento, compreensão, tarefas por pessoa e acompanhamento; persistência local e IA no protótipo, não copiadas.
- CiviLink Global (Most Coherent Award, Hoobit): https://devpost.com/software/civilink-global-mlvpqd — perguntas de perfil, benefícios elegíveis, explicação e solicitação; backend declarado mockado, não copiamos essa restrição.
- Tanda (Best Social Impact Product, BoothHacks): https://devpost.com/software/hackathon-fiona-nick-ali-patrick — inclusão intergeracional por meio de um processo financeiro familiar.
- Register Yo Self (Celo L2 Pool Prize, ETHGlobal Taipei): https://ethglobal.com/showcase/register-yo-self-7ycy6 — identificação associada a uma finalidade concreta, o credenciamento.
Conclusão aplicada: começar pela intenção, explicar uma tarefa de cada vez e mostrar a situação individual; não apresentar a arquitetura como um formulário para o cidadão.

## Decisões e implementação
- Uma entrada por família e uma preferência de dicas; dicas ativadas por padrão para avaliação, desativáveis sem reiniciar. Mesmas telas e chamadas nos dois modos.
- Visão geral com próximo passo por perfil e estado. Para beneficiários: convite, identificação, espera de revisão, decisão, proteção/impedimento, recebimento. Para operadores: revisão documental, comunicação, identificação, análise e acompanhamento financeiro.
- Título e texto das responsabilidades conforme o perfil. A visão geral vem antes do guia, que continua opcional. Etapas completas em detalhes expansíveis.
- Comprovantes individuais com estado registrado. Envio pendente/aprovado não reaparece como ação principal; substituição explícita permanece acessível. Provas inválidas ficam em detalhes de teste.
- Recebimento: janela só oferecida quando ausente, revisão após prazo e escolha, cotação quando possível, alteração de escolha em detalhes. Autorizações e confirmações humanas continuam obrigatórias. Nenhuma decisão automática; sem mudanças de API, banco, regras financeiras ou segurança.
- A demonstração exige mudança de personagens para simular as partes independentes. Isso não é uma responsabilidade do usuário final em operação real. Não afirmamos que a quantidade de atos de negócio foi reduzida; o foco é diminuir decisões de navegação e controles simultâneos.

## Evidências até este checkpoint
- TypeScript/Vite aprovado.
- Browser-inbox: 109 respostas de API, zero erros; privacidade antes de identificar, envio e revisão. Reexecutado após o ajuste de linguagem.
- Browser-ui-audit: 21 estados/páginas, zero violações detectadas e zero overflow nos casos testados, antes do último ajuste de linguagem/ordenação. Não equivale à certificação WCAG integral.
- Browser-guide-rate: recuperação de 429 de criação.
- Browser-ui-recovery: recuperação de 503, foco/teclado, histórico de navegação e troca explícita de personagem; aprovado após o último ajuste.
- Browser-unified A guiado: 60 POST observados, 6 atos, recebimentos concluídos, zero erros; executado antes do último ajuste cosmético.
- Não há validação humana nem publicação pública. A análise de facilidade é uma hipótese de UX; precisa de teste com pessoas reais.

- Browser-unified B livre: 46 POST observados, 4 atos, proteção do menor, impedimento e contestação ON_HOLD; zero erros. A/B executados em sequência; 318,98 s incluindo espera deliberada para respeitar quotas. B não executou o recebimento supervisionado.
