# Experiência livre — Perene V3

> Documento histórico de um baseline anterior. Para o estado vigente, consulte [o índice](README.md) e [a arquitetura atual](ARCHITECTURE_CURRENT.md).

A jornada da banca permanece disponível na página inicial, mas não substitui uma interface livre utilizável. A visão geral é orientada ao estado retornado pela API e ao personagem autorizado. Caso encerrado mostra recebimento concluído, valores/cotas reais do simulador, comprovantes e etapas; contestação explica o bloqueio. Identidade pendente, documentos, convite e autorização apontam para a seção correspondente. Não inferir dados que a API não disponibilizou.

Seções: Visão geral, Pessoas, Documentos, Análise do caso, Recebimento e Histórico. As ações existentes foram redistribuídas sem alteração de API, permissão ou banco. Troca de personagem e reinício são opções de demonstração, não passos da sucessão. Navegação por URL de seção e popstate; troca de personagem volta à visão geral. O registro patrimonial separa vontade, documentos e histórico e impede edição na interface quando já existe caso, preservando o gate do servidor. Dados técnicos de documentos ficam em detalhes expansíveis; registro nulo sintético é apresentado como ausente. Documentos substituídos ficam no histórico expansível. Erros oferecem atualização sem repetir mutação.

## Verificação
Build TypeScript/Vite e formatação aprovados. Browser Edge: modo livre A desktop concluiu ambas operações; B mobile demonstrou bloqueio por contestação; caixa privada e revisão documental mobile; QR/PDF/verificação e isolamento. Capturas reais inspecionadas em local-data/browser-guide. A UI não é certificação de acessibilidade formal nem teste com idosos ou pessoas em luto: piloto humano permanece pendente. Não houve alteração no backend nem deploy público.
